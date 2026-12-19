import json
import re
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import confusion_matrix, precision_recall_fscore_support

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data' / 'raw' / 'mfgnet_gear'
items = json.loads((SOURCE / 'manifest.json').read_text()) if (SOURCE / 'manifest.json').exists() else []
labels = ['G0','P0','W0','R0']
result = {'datasets': [{'name':'MFGNet-Gear', 'license':'CC BY 4.0', 'type':'synthetic 3D meshes', 'available_samples':len(items), 'processed_samples':0, 'categories':labels, 'model':'Random forest on mesh geometry', 'model_version':'1', 'metrics':'Not evaluated', 'samples':[]}, {'name':'Gear Inspection Dataset', 'license':'Research use subject to original terms', 'type':'public gear photographs', 'available_samples':0, 'processed_samples':0, 'categories':[], 'model':'None', 'model_version':'None', 'metrics':'Not evaluated', 'samples':[]}], 'generated_at':datetime.now(timezone.utc).isoformat()}
result['datasets'].append({'name':'Real helicopter maintenance photographs','license':'Customer supplied only','type':'real helicopter photographs','available_samples':0,'processed_samples':0,'categories':[],'model':'None','model_version':'None','metrics':'Not evaluated','samples':[]})
source_info = SOURCE / 'source.json'
result['datasets'][0]['dataset_version'] = json.loads(source_info.read_text()).get('revision','unknown') if source_info.exists() else 'unknown'

def mesh_features(path):
    with path.open('rb') as stream:
        header = bytearray()
        while not (header.endswith(b'end_header\n') or header.endswith(b'end_header\r\n')):
            block = stream.read(1)
            if not block or len(header)>10000: raise ValueError('Invalid PLY header')
            header.extend(block)
        text = header.decode('ascii')
        if 'format binary_little_endian' not in text: raise ValueError('Unexpected PLY format')
        vertices = int(re.search(r'element vertex (\d+)', text).group(1))
        faces = int(re.search(r'element face (\d+)', text).group(1))
        coordinates = np.frombuffer(stream.read(vertices*12), dtype='<f4').reshape(-1,3)
        spread = coordinates.max(axis=0)-coordinates.min(axis=0)
        return [vertices,faces,*spread.tolist(),*coordinates.std(axis=0).tolist()]

if len(items)>=12:
    features = np.array([mesh_features(SOURCE / item['file']) for item in items])
    actual = np.array([item['label'] for item in items])
    train = [i for i,item in enumerate(items) if not item['file'].endswith('00003.PLY')]
    test = [i for i,item in enumerate(items) if item['file'].endswith('00003.PLY')]
    model = RandomForestClassifier(n_estimators=100, random_state=42)
    model.fit(features[train], actual[train])
    predicted = model.predict(features[test])
    precision,recall,f1,_ = precision_recall_fscore_support(actual[test],predicted,labels=labels,average='macro',zero_division=0)
    dataset = result['datasets'][0]
    dataset['processed_samples'] = len(items)
    dataset['metrics'] = {'precision_macro':round(float(precision),3),'recall_macro':round(float(recall),3),'f1_macro':round(float(f1),3),'confusion_matrix':confusion_matrix(actual[test],predicted,labels=labels).tolist(),'tested_samples':len(test),'incorrect_predictions':int(sum(actual[test]!=predicted)),'split':'2 train / 1 test per class, same gear design; exploratory only'}
    dataset['samples'] = [{**item,'prediction':str(predicted[test.index(i)]) if i in test else None,'correct':bool(predicted[test.index(i)]==item['label']) if i in test else None,'split':'test' if i in test else 'train'} for i,item in enumerate(items)]
(ROOT / 'data' / 'evaluation.json').write_text(json.dumps(result,indent=2))
print(json.dumps(result['datasets'][0]['metrics']))
