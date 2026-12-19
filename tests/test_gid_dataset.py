import json
import sys
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))
from app import app

def test_gid_images_and_annotations():
    source = ROOT / 'data' / 'raw' / 'gid'
    manifest = json.loads((source / 'manifest.json').read_text())
    coco = json.loads((source / 'annotations.json').read_text(encoding='utf-8'))
    assert len(manifest) == 15
    assert {tuple(item['labels']) for item in manifest} == {(1,), (2,), (3,)}
    assert len(coco['images']) == 2000
    assert len(coco['annotations']) == 28575
    for item in manifest:
        with Image.open(source / item['image']) as image:
            image.verify()
        assert item['image_id'] in {image['id'] for image in coco['images']}

def test_gid_prediction_endpoint_and_recorded_metrics():
    source = ROOT / 'data' / 'raw' / 'gid'
    manifest = json.loads((source / 'manifest.json').read_text())
    sample = manifest[-1]
    client = TestClient(app)
    technician = client.post('/api/login',json={'name':'Sam Rivera','password':'TechDemo2026!'}).json()['token']
    developer = client.post('/api/login',json={'name':'Dev Analyst','password':'DevDemo2026!'}).json()['token']
    denied = client.post(f"/api/datasets/gid/samples/{sample['image']}/run", headers={'x-token':technician})
    assert denied.status_code == 403
    response = client.post(f"/api/datasets/gid/samples/{sample['image']}/run", headers={'x-token':developer})
    assert response.status_code == 200
    result = response.json()
    assert result['expected_label'] in ('hp_cm','hp_cd','kp')
    assert result['prediction'] in ('hp_cm','hp_cd','kp')
    assert result['matched'] == (result['expected_label'] == result['prediction'])
    report = json.loads((ROOT / 'data' / 'evaluation.json').read_text())['datasets'][1]
    assert report['metrics']['tested_samples'] == 3
    assert report['metrics']['incorrect_predictions'] == sum(item['correct'] is False for item in report['samples'])
