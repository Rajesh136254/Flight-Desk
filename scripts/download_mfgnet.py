import json
import re
from pathlib import Path
import requests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data' / 'raw' / 'mfgnet_gear'
OUT.mkdir(parents=True, exist_ok=True)
base = 'https://huggingface.co'
session = requests.Session()
records = []
revision = session.get(f'{base}/api/datasets/rsmei/MFGNet-Gear',timeout=30).json().get('sha','unknown')
for label in ('G0','P0','W0','R0'):
    directory = f'mesh_ply/T20ID10{label}'
    response = session.get(f'{base}/api/datasets/rsmei/MFGNet-Gear/tree/main/{directory}', params={'limit': 20}, timeout=30)
    response.raise_for_status()
    files = [x for x in response.json() if x['path'].lower().endswith('.ply')][:3]
    for item in files:
        name = Path(item['path']).name
        target = OUT / name
        if not target.exists():
            result = session.get(f'{base}/datasets/rsmei/MFGNet-Gear/resolve/main/{item["path"]}', timeout=90)
            result.raise_for_status(); target.write_bytes(result.content)
        with target.open('rb') as stream:
            header = stream.read(256)
        if not header.startswith(b'ply'):
            raise ValueError(f'Invalid PLY file: {name}')
        records.append({'file': name, 'label': label, 'format': 'ply', 'source': item['path'], 'bytes': target.stat().st_size})
(OUT / 'manifest.json').write_text(json.dumps(records, indent=2))
(OUT / 'source.json').write_text(json.dumps({'dataset':'rsmei/MFGNet-Gear','revision':revision,'license':'CC BY 4.0'},indent=2))
print(f'Downloaded {len(records)} actual MFGNet mesh samples')
