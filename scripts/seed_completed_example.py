"""Create a traceable fictional inspection through the public API."""
import io
import sys
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT / 'backend'))
from app import app

client = TestClient(app)
def headers(name,password):
    response = client.post('/api/login',json={'name':name,'password':password})
    response.raise_for_status()
    return {'x-token':response.json()['token']}

admin = headers('Alex Morgan','AdminDemo2026!')
jobs = client.get('/api/jobs',headers=admin).json()
target = next((job for job in jobs if job['registration']=='DEMO-H002' and job['schedule'].startswith('20-hour') and job['status']!='Approved'),None)
if target is None:
    raise SystemExit('Completed example already exists or the fictional job is unavailable')
job_id = target['id']
technician = headers('Sam Rivera','TechDemo2026!')
detail = client.get(f'/api/jobs/{job_id}',headers=technician).json()

image = Image.new('RGB',(640,440),'#ccd7d8')
draw = ImageDraw.Draw(image)
draw.ellipse((190,70,450,330),outline='#466773',width=16)
draw.ellipse((265,145,375,255),outline='#466773',width=10)
draw.text((150,365),'SYNTHETIC DEMONSTRATION IMAGE',fill='#1f4854')
buffer = io.BytesIO(); image.save(buffer,format='JPEG')

for task in detail['checklist']['tasks']:
    result = {'outcome':'Pass','comments':'Fictional demonstration record. Human visual observation recorded.'}
    if task['measurement_required']:
        result.update(measurement_value='1',measurement_unit='demo unit',instrument_id='SIM-INSTRUMENT',calibration_status='demonstration only')
    response = client.post(f"/api/jobs/{job_id}/results/{task['key']}",json=result,headers=technician)
    response.raise_for_status()
    if task['photo_required']:
        response = client.post(f"/api/jobs/{job_id}/evidence/{task['key']}",files=[('files',('synthetic-demo.jpg',buffer.getvalue(),'image/jpeg'))],headers=technician)
        response.raise_for_status()

client.post(f'/api/jobs/{job_id}/submit',headers=technician).raise_for_status()
qa = headers('Jordan Lee','QaDemo2026!')
detail = client.get(f'/api/jobs/{job_id}',headers=qa).json()
for evidence in detail['evidence']:
    client.post(f"/api/evidence/{evidence['id']}/reviewed",headers=qa).raise_for_status()
client.post(f'/api/jobs/{job_id}/review',json={'decision':'Approved','comments':'Fictional demonstration review of synthetic evidence only.'},headers=qa).raise_for_status()
report = client.get(f'/api/jobs/{job_id}/report',headers=qa)
report.raise_for_status()
print(f'Created approved fictional inspection {job_id} and PDF ({len(report.content)} bytes)')
