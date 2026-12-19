"""Exercise the built frontend in a real Chrome browser."""
import subprocess
import sys
import time
from pathlib import Path

import requests
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SCREENSHOTS = ROOT / 'work'
SCREENSHOTS.mkdir(exist_ok=True)
process = subprocess.Popen([sys.executable,'-m','uvicorn','app:app','--app-dir','backend','--host','127.0.0.1','--port','8765'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
try:
    for attempt in range(30):
        try:
            requests.get('http://127.0.0.1:8765/',timeout=2).raise_for_status()
            break
        except requests.RequestException:
            time.sleep(.3)
    else:
        raise RuntimeError('Local HTTP server did not start')
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
        page = browser.new_page(viewport={'width':1440,'height':900})
        page.goto('http://127.0.0.1:8765/',wait_until='networkidle')
        page.get_by_placeholder('Account name').fill('Alex Morgan')
        page.get_by_placeholder('Password').fill('AdminDemo2026!')
        page.get_by_role('button',name='Sign in').click()
        page.get_by_text('Inspection dashboard').wait_for()
        page.screenshot(path=str(SCREENSHOTS / 'dashboard.png'),full_page=True)
        page.get_by_role('button',name='AI Image Analysis').click()
        page.get_by_text('AI image analysis',exact=True).wait_for()
        page.get_by_text('DEMO-H002').wait_for()
        page.get_by_label('Open profile').click()
        page.get_by_role('button',name='Sign out').click()
        page.get_by_placeholder('Account name').fill('Dev Analyst')
        page.get_by_placeholder('Password').fill('DevDemo2026!')
        page.get_by_role('button',name='Sign in').click()
        page.get_by_role('button',name='AI Dataset Testing').click()
        page.get_by_role('button',name='Load results').click()
        page.get_by_text('Gear Inspection Dataset (GID)').wait_for()
        page.get_by_role('button',name='Run analysis').first.click()
        page.get_by_text('Expected hp_cm').wait_for()
        page.screenshot(path=str(SCREENSHOTS / 'dataset-dashboard.png'),full_page=True)
        browser.close()
    print('Browser sign-in, dashboard and GID sample analysis passed')
finally:
    process.terminate()
    process.wait(timeout=10)
