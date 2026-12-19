"""Start the built app briefly and check the normal HTTP entry points."""
import subprocess
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
process = subprocess.Popen([sys.executable,'-m','uvicorn','app:app','--app-dir','backend','--host','127.0.0.1','--port','8765'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
try:
    for attempt in range(30):
        try:
            home = requests.get('http://127.0.0.1:8765/',timeout=2)
            break
        except requests.RequestException:
            time.sleep(.3)
    else:
        raise RuntimeError('Local HTTP server did not start')
    assert home.status_code == 200 and b'Flight Desk' in home.content
    login = requests.post('http://127.0.0.1:8765/api/login',json={'name':'Alex Morgan','password':'AdminDemo2026!'},timeout=5)
    login.raise_for_status()
    token = login.json()['token']
    dashboard = requests.get('http://127.0.0.1:8765/api/dashboard',headers={'x-token':token},timeout=5)
    dashboard.raise_for_status()
    print('HTTP home, login and PostgreSQL-backed dashboard passed')
finally:
    process.terminate()
    process.wait(timeout=10)
