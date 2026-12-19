from fastapi.testclient import TestClient
from app import app

client = TestClient(app)

def admin_token():
    return client.post('/api/login',json={'name':'Alex Morgan','password':'AdminDemo2026!'}).json()['token']

def test_admin_creates_role_account():
    token = admin_token()
    headers = {'x-token':token}
    created = client.post('/api/users',json={'name':'New Inspector','role':'qa','password':'InspectorPass2026!'},headers=headers)
    assert created.status_code == 200
    signed_in = client.post('/api/login',json={'name':'New Inspector','password':'InspectorPass2026!'})
    assert signed_in.status_code == 200
    assert signed_in.json()['user']['role'] == 'qa'
    assert client.post('/api/users',json={'name':'Unauthorised','role':'admin','password':'Password1234!'},headers={'x-token':signed_in.json()['token']}).status_code == 403

def test_schedule_revision_retains_job_interval():
    headers = {'x-token':admin_token()}
    schedules = client.get('/api/schedules',headers=headers).json()
    schedule = next(item for item in schedules if item['interval_hours'] == 30)
    job = next(item for item in client.get('/api/jobs',headers=headers).json() if item['schedule_id'] == schedule['id'])
    original = client.get(f"/api/jobs/{job['id']}",headers=headers).json()['schedule']['interval_hours']
    revised = client.put(f"/api/schedules/{schedule['id']}",json={'programme':schedule['programme'],'name':schedule['name'],'interval_hours':40,'warning_hours':5,'warning_days':7},headers=headers)
    assert revised.status_code == 200
    assert revised.json()['revision'] == 2
    history = client.get(f"/api/schedules/{schedule['id']}/revisions",headers=headers).json()
    assert len(history) == 1
    assert client.get(f"/api/jobs/{job['id']}",headers=headers).json()['schedule']['interval_hours'] == original

def test_job_assignment_requires_admin_and_technician():
    headers = {'x-token':admin_token()}
    job = next(item for item in client.get('/api/jobs',headers=headers).json() if item['status']=='Due')
    users = client.get('/api/users',headers=headers).json()
    technician = next(item for item in users if item['role']=='technician')
    assigned = client.post(f"/api/jobs/{job['id']}/assign",json={'technician_id':technician['id']},headers=headers)
    assert assigned.status_code == 200
    assert assigned.json()['technician_id'] == technician['id']
    qa_token = client.post('/api/login',json={'name':'Jordan Lee','password':'QaDemo2026!'}).json()['token']
    assert client.post(f"/api/jobs/{job['id']}/assign",json={'technician_id':technician['id']},headers={'x-token':qa_token}).status_code == 403
    another = client.post('/api/users',json={'name':'Other Technician','role':'technician','password':'OtherTechPass2026!'},headers=headers)
    assert another.status_code == 200
    other_token = client.post('/api/login',json={'name':'Other Technician','password':'OtherTechPass2026!'}).json()['token']
    denied = client.post(f"/api/jobs/{job['id']}/results/gearbox",json={'outcome':'Pass'},headers={'x-token':other_token})
    assert denied.status_code == 403
