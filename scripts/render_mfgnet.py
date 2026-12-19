"""Render clearly labelled orthographic previews of the synthetic PLY meshes."""
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data' / 'raw' / 'mfgnet_gear'
OUTPUT = ROOT / 'data' / 'processed' / 'mfgnet_renders'
OUTPUT.mkdir(parents=True,exist_ok=True)
for item in json.loads((SOURCE / 'manifest.json').read_text()):
    with (SOURCE / item['file']).open('rb') as source:
        header = bytearray()
        while not (header.endswith(b'end_header\n') or header.endswith(b'end_header\r\n')):
            header.extend(source.read(1))
        count = int(re.search(r'element vertex (\d+)',header.decode('ascii')).group(1))
        coordinates = np.frombuffer(source.read(count*12),dtype='<f4').reshape(-1,3)
    projected = coordinates[:,[0,1]]
    minimum = projected.min(axis=0)
    extent = np.maximum(projected.max(axis=0)-minimum,0.001)
    points = ((projected-minimum)/extent*420+46).astype(int)
    image = Image.new('RGB',(512,550),'#eef3f3')
    draw = ImageDraw.Draw(image)
    for x,y in points[::max(1,len(points)//25000)]:
        draw.ellipse((int(x)-2,int(y)-2,int(x)+2,int(y)+2),fill='#316b72')
    draw.text((24,518),'SYNTHETIC 3D MESH RENDER',fill='#18545b')
    image.save(OUTPUT / (Path(item['file']).stem+'.png'))
print(f'Rendered {len(list(OUTPUT.glob("*.png")))} synthetic previews')
