import os
import shutil
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TEST_DB = Path(tempfile.mkdtemp(prefix='rotorlog-tests-'))
os.environ['DATABASE_URL'] = 'sqlite:///' + str(TEST_DB / 'test.db').replace('\\','/')
sys.path.insert(0, str(ROOT / 'backend'))
import app
app.STORAGE = TEST_DB / 'storage'
app.STORAGE.mkdir()
import seed
seed.seed_demo_data()

def pytest_sessionfinish(session, exitstatus):
    app.engine.dispose()
    shutil.rmtree(TEST_DB)
