"""Exploratory image-level test of the three original GID category IDs."""
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import confusion_matrix, precision_recall_fscore_support
import joblib

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data' / 'raw' / 'gid'
manifest = json.loads((SOURCE / 'manifest.json').read_text())
coco = json.loads((SOURCE / 'annotations.json').read_text(encoding='utf-8'))
categories = {item['id']: item['name'] for item in coco['categories']}
if len(manifest) < 15 or any(len(item['labels']) != 1 for item in manifest):
    raise SystemExit('Expected five single-category samples per category')

def features(path):
    image = Image.open(path).convert('L').resize((64,64))
    pixels = np.asarray(image, dtype=np.float32)/255
    histogram = np.histogram(pixels,bins=16,range=(0,1),density=True)[0]
    quadrants = [float(part.mean()) for part in (pixels[:32,:32],pixels[:32,32:],pixels[32:,:32],pixels[32:,32:])]
    return np.concatenate([histogram,quadrants,[pixels.std()]])

X = np.array([features(SOURCE / item['image']) for item in manifest])
y = np.array([item['labels'][0] for item in manifest])
# Keep photographs sharing a visible capture identifier in the same split.
train = [0,1,2,6,8,9,10,11,12]
validation = [3,5,13]
test = [4,7,14]
model = RandomForestClassifier(n_estimators=100,random_state=42)
model.fit(X[train],y[train])
MODEL_PATH = ROOT / 'data' / 'processed' / 'gid_model.joblib'
MODEL_PATH.parent.mkdir(parents=True,exist_ok=True)
joblib.dump(model,MODEL_PATH)
validation_predictions = model.predict(X[validation])
predictions = model.predict(X[test])
precision,recall,f1,_ = precision_recall_fscore_support(y[test],predictions,labels=[1,2,3],average='macro',zero_division=0)
report = json.loads((ROOT / 'data' / 'evaluation.json').read_text())
report['datasets'][1] = {
    'name':'Gear Inspection Dataset (GID)',
    'license':'Non-commercial research or teaching only',
    'type':'public gear photographs',
    'available_samples':len(manifest),
    'processed_samples':len(manifest),
    'categories':[categories[i] for i in (1,2,3)],
    'model':'Random forest on grayscale histogram and image regions',
    'model_version':'1',
    'dataset_version':'Google Drive archive 1CZo-Ab5BXkTjV-b1-NIFzYMjfJQMl4nG',
    'metrics':{'precision_macro':round(float(precision),3),'recall_macro':round(float(recall),3),'f1_macro':round(float(f1),3),'confusion_matrix':confusion_matrix(y[test],predictions,labels=[1,2,3]).tolist(),'tested_samples':len(test),'incorrect_predictions':int(sum(y[test]!=predictions)),'validation_correct':int(sum(y[validation]==validation_predictions)),'validation_samples':len(validation),'split':'9 training, 3 validation, 3 test images; tiny exploratory sample'},
    'samples':[{**item,'label':categories[item['labels'][0]],'prediction':categories[int(predictions[test.index(i)])] if i in test else None,'correct':bool(predictions[test.index(i)]==y[i]) if i in test else None,'split':'train' if i in train else 'validation' if i in validation else 'test'} for i,item in enumerate(manifest)]
}
(ROOT / 'data' / 'evaluation.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report['datasets'][1]['metrics']))
