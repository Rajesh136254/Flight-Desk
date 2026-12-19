"""Generate a sample PDF for an incomplete fictional job."""
import sys
from pathlib import Path
from fastapi.testclient import TestClient

sys.path.insert(0,str(Path(__file__).resolve().parents[1] / 'backend'))
from app import app

client = TestClient(app)
token = client.post('/api/login',json={'name':'Jordan Lee','password':'QaDemo2026!'}).json()['token']
headers = {'x-token':token}
job = next(item for item in client.get('/api/jobs',headers=headers).json() if item['status']=='Due')
report = client.get(f"/api/jobs/{job['id']}/report",headers=headers)
report.raise_for_status()
print(f"Generated incomplete report for job {job['id']}: {len(report.content)} bytes")
