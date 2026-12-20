import io
import importlib
import json
import sys
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image
from pypdf import PdfReader

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
from app import app, SessionLocal, Aircraft, User, Job, Schedule, Checklist, Base, engine
from sqlalchemy import select

client = TestClient(app)

def auth(role):
    names = {'admin':('Alex Morgan','AdminDemo2026!'),'technician':('Sam Rivera','TechDemo2026!'),'qa':('Jordan Lee','QaDemo2026!'),'developer':('Dev Analyst','DevDemo2026!')}
    name,password = names[role]
    token = client.post('/api/login',json={'name':name,'password':password}).json()['token']
    return {'x-token':token}

def test_postgres_urls_use_psycopg3_driver():
    normalize = importlib.import_module('app').normalize_database_url
    assert normalize('postgresql://user:pass@db.example/test').drivername == 'postgresql+psycopg'
    assert normalize('postgres://user:pass@db.example/test').drivername == 'postgresql+psycopg'
    assert normalize('sqlite:///test.db').drivername == 'sqlite'

def test_deploy_flag_runs_demo_seed_during_startup(monkeypatch):
    seed_module = importlib.import_module('seed')
    calls = []

    def fake_seed():
        calls.append(True)
        return True

    monkeypatch.setenv('SEED_DEMO_DATA', 'true')
    monkeypatch.setattr(seed_module, 'seed_demo_data', fake_seed)
    with TestClient(app):
        pass
    assert calls == [True]

def test_agent_chat_answers_and_blocks_non_admin_actions(monkeypatch):
    module = importlib.import_module('app')
    responses = [
        json.dumps({'reply':'There are inspections in your workspace.','action':None}),
        json.dumps({'reply':'I can help raise an inspection.','action':{'type':'raise_inspection','aircraft_id':1,'schedule_id':1,'hours':100}}),
    ]

    async def fake_completion(messages):
        return responses.pop(0)

    monkeypatch.setattr(module, 'request_agent_completion', fake_completion)
    admin_reply = client.post('/api/agent/chat', json={'message':'How many inspections are open?'}, headers=auth('admin'))
    assert admin_reply.status_code == 200
    assert admin_reply.json() == {'reply':'There are inspections in your workspace.','action':None}

    technician_reply = client.post('/api/agent/chat', json={'message':'Raise an inspection'}, headers=auth('technician'))
    assert technician_reply.status_code == 200
    assert technician_reply.json()['action'] is None
    assert 'Only the Shop Incharge' in technician_reply.json()['reply']

def test_dataset_samples_are_real_ply():
    root = Path(__file__).resolve().parents[1]
    import json
    items = json.loads((root / 'data/raw/mfgnet_gear/manifest.json').read_text())
    assert len(items) == 12
    assert {x['label'] for x in items} == {'G0','P0','W0','R0'}
    assert all((root / 'data/raw/mfgnet_gear' / x['file']).read_bytes().startswith(b'ply') for x in items)

def test_admin_registers_aircraft_and_creates_due_job():
    created = client.post('/api/aircraft',json={'registration':'DEMO-NEW','manufacturer':'Fictional Rotorworks','model':'HX-3','serial':'SIM-NEW','programme':'Demonstration programme','hours':0},headers=auth('admin'))
    assert created.status_code == 200
    aircraft_id = created.json()['id']
    updated = client.post(f'/api/aircraft/{aircraft_id}/hours?hours=25',headers=auth('admin'))
    assert updated.status_code == 200
    assert len(updated.json()['created_jobs']) == 1
    job = client.get(f"/api/jobs/{updated.json()['created_jobs'][0]}",headers=auth('admin')).json()
    assert job['schedule']['interval_hours'] == 20
    assert job['checklist']['version'] == 1

def test_inspection_workflow(monkeypatch):
    async def vision_result(data, component):
        return {'component':component,'image_quality':'Adequate for review',
                'visual_assessment':'Possible defect detected','possible_defects':[],
                'limitations':'Synthetic test observation','analysis_completed':True}

    monkeypatch.setattr(importlib.import_module('app'), 'analyse', vision_result)
    with SessionLocal() as db:
        aircraft = db.scalar(select(Aircraft).where(Aircraft.registration == 'DEMO-H001'))
        original = float(aircraft.hours)
        aircraft_id = aircraft.id
    response = client.post(f'/api/aircraft/{aircraft_id}/hours?hours=21', headers=auth('admin'))
    assert response.status_code == 200
    assert response.json()['created_jobs']
    job_id = response.json()['created_jobs'][0]
    with SessionLocal() as db:
        job = db.get(Job, job_id)
        checklist = db.get(Checklist, job.checklist_id)
        tasks = json.loads(checklist.tasks_json)
        for task in tasks:
            if task['photo_required'] and not task['measurement_required']:
                task['human_required'] = False
        checklist.tasks_json = json.dumps(tasks)
        db.commit()
    detail = client.get(f'/api/jobs/{job_id}', headers=auth('technician')).json()
    assert detail['checklist']['version'] == 1
    assert client.post(f'/api/jobs/{job_id}/submit', headers=auth('technician')).status_code == 409
    image = Image.new('RGB', (300,300), 'white')
    for x in range(0,300,20):
        for y in range(0,300,20): image.putpixel((x,y), (0,0,0))
    buffer = io.BytesIO(); image.save(buffer,format='PNG')
    photo_task = next(task for task in detail['checklist']['tasks'] if task['photo_required'])
    photo_url = f"/api/jobs/{job_id}/evidence/{photo_task['key']}"
    photo_file = [('files', ('sample.png', buffer.getvalue(), 'image/png'))]
    headers = auth('technician')
    uploaded = client.post(photo_url, files=photo_file, headers=headers)
    assert uploaded.status_code == 200
    old_id = uploaded.json()[0]['id']
    failed = client.post(photo_url, params={'replace_id':old_id}, files=[('files', ('bad.jpg', b'bad', 'image/jpeg'))], headers=headers)
    assert failed.status_code == 422
    assert client.get(f'/api/evidence/{old_id}/file', headers=headers).status_code == 200
    replaced = client.post(photo_url, params={'replace_id':old_id}, files=photo_file, headers=headers)
    assert replaced.status_code == 200
    new_id = replaced.json()[0]['id']
    assert client.get(f'/api/evidence/{old_id}/file', headers=headers).status_code == 404
    assert client.delete(f'/api/jobs/{job_id}/evidence/{new_id}', headers=headers).status_code == 200
    assert client.get(f'/api/jobs/{job_id}', headers=headers).json()['evidence'] == []
    for task in sorted(detail['checklist']['tasks'], key=lambda task: task['photo_required']):
        payload={'outcome':'Pass','comments':'Demonstration observation'}
        if task['measurement_required']:
            payload.update(measurement_value='1',measurement_unit='mm',instrument_id='SIM-01',calibration_status='current')
        if task['human_required']:
            assert client.post(f"/api/jobs/{job_id}/results/{task['key']}",json=payload,headers=auth('technician')).status_code == 200
        if task['photo_required']:
            waiting = client.get(f'/api/jobs/{job_id}',headers=auth('technician')).json()
            assert waiting['status'] == 'In Progress'
            assert any('clear photograph' in item for item in waiting['verification']['missing'])
            upload_url = f"/api/jobs/{job_id}/evidence/{task['key']}"
            photo = ('files', ('sample.png', buffer.getvalue(), 'image/png'))
            invalid = ('files', ('download.jpg', b'<html>saved web page</html>', 'image/jpeg'))
            rejected = client.post(upload_url, files=[photo, invalid], headers=auth('technician'))
            assert rejected.status_code == 422
            assert 'download.jpg' in rejected.json()['detail']
            camera_photo = io.BytesIO()
            image.save(camera_photo, format='MPO', save_all=True, append_images=[image.copy()])
            accepted = client.post(upload_url, files=[photo, ('files', ('camera.jpg', camera_photo.getvalue(), 'image/jpeg'))], headers=auth('technician'))
            assert accepted.status_code == 200
            assert len(accepted.json()) == 2
    assert client.get(f'/api/jobs/{job_id}/verify',headers=auth('technician')).json()['ready']
    draft = client.get(f'/api/jobs/{job_id}',headers=auth('technician')).json()
    assert draft['status'] == 'In Progress'
    assert draft['verification']['ready']
    response = client.post(f'/api/jobs/{job_id}/submit', headers=auth('technician'))
    assert response.status_code == 200
    submitted = client.get(f'/api/jobs/{job_id}',headers=auth('qa')).json()
    assert submitted['status'] == 'Submitted for QA'
    assert len(submitted['results']) == sum(task['human_required'] for task in detail['checklist']['tasks'])
    history = submitted['audit']
    assert any(entry['action'] == 'report generated' for entry in history)
    assert client.post(f'/api/jobs/{job_id}/review',json={'decision':'Approved','comments':'Approved'},headers=auth('technician')).status_code == 403
    detail = client.get(f'/api/jobs/{job_id}',headers=auth('qa')).json()
    for evidence in detail['evidence']:
        assert client.post(f"/api/evidence/{evidence['id']}/reviewed",headers=auth('qa')).status_code == 200
    assert client.post(f'/api/jobs/{job_id}/review',json={'decision':'Approved','comments':'Demo QA approval'},headers=auth('qa')).status_code == 200
    report = client.get(f'/api/jobs/{job_id}/report',headers=auth('qa'))
    assert report.status_code == 200 and report.content.startswith(b'%PDF')
    text = '\n'.join(page.extract_text() for page in PdfReader(io.BytesIO(report.content)).pages)
    assert 'DEMO-H001' in text
    assert 'AI observation' in text
    assert 'Demo QA approval' in text
    assert 'Measurement' in text
    assert client.get(f'/api/jobs/{job_id}',headers=auth('qa')).json()['audit']
