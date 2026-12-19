"""Read a small research sample from GID's Google Drive ZIP via byte ranges."""
import io
import json
import re
import zipfile
from pathlib import Path

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data' / 'raw' / 'gid'
OUT.mkdir(parents=True, exist_ok=True)
FILE_ID = '1CZo-Ab5BXkTjV-b1-NIFzYMjfJQMl4nG'

class RemoteZip(io.RawIOBase):
    def __init__(self):
        self.session = requests.Session()
        page = self.session.get(f'https://drive.google.com/uc?export=download&id={FILE_ID}', timeout=30)
        page.raise_for_status()
        form = BeautifulSoup(page.text, 'html.parser').find('form')
        if form is None:
            raise RuntimeError('Google Drive download confirmation unavailable')
        fields = {entry['name']:entry.get('value','') for entry in form.find_all('input') if entry.get('name')}
        self.url = form['action']
        self.params = fields
        check = self.session.get(self.url, params=self.params, headers={'Range':'bytes=0-0'}, timeout=30)
        check.raise_for_status()
        self.size = int(check.headers['Content-Range'].split('/')[-1])
        self.position = 0
        self.cache = {}

    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.position
    def seek(self, offset, whence=0):
        self.position = offset if whence == 0 else self.position + offset if whence == 1 else self.size + offset
        return self.position
    def read(self, amount=-1):
        if amount < 0: amount = self.size - self.position
        end = min(self.size, self.position + amount)
        parts = []
        while self.position < end:
            block = self.position // 1048576
            if block not in self.cache:
                start = block * 1048576
                stop = min(self.size - 1, start + 1048575)
                response = self.session.get(self.url, params=self.params, headers={'Range':f'bytes={start}-{stop}'}, timeout=60)
                if response.status_code != 206:
                    raise RuntimeError(f'Range request failed: {response.status_code}')
                self.cache[block] = response.content
            chunk = self.cache[block]
            start = self.position % 1048576
            length = min(end-self.position, len(chunk)-start)
            parts.append(chunk[start:start+length]); self.position += length
        return b''.join(parts)

remote = RemoteZip()
with zipfile.ZipFile(remote) as archive:
    members = [member for member in archive.infolist() if not member.is_dir()]
    (OUT / 'archive_listing.json').write_text(json.dumps([{'name':m.filename,'size':m.file_size} for m in members[:100]],indent=2))
    print('Archive members:', len(members))
    print('First names:', repr([m.filename for m in members[:15]]).encode('ascii','backslashreplace').decode())
    images = [m for m in members if m.filename.lower().endswith(('.png','.jpg','.jpeg','.bmp'))]
    annotations = [m for m in members if m.filename.lower().endswith('.json')]
    print('Annotations:', [(m.filename.encode('ascii','backslashreplace').decode(),m.file_size) for m in annotations[:10]])
    licenses = [m for m in members if Path(m.filename).name.lower() == 'license.docx']
    if licenses:
        (OUT / 'License.docx').write_bytes(archive.read(licenses[0]))
    if annotations:
        (OUT / 'annotations.json').write_bytes(archive.read(annotations[0]))
    coco = json.loads((OUT / 'annotations.json').read_text(encoding='utf-8'))
    image_ids = {image['file_name']:image['id'] for image in coco['images']}
    labels_by_id = {}
    for annotation in coco['annotations']:
        labels_by_id.setdefault(annotation['image_id'],set()).add(annotation['category_id'])
    selected = []
    for category in (1,2,3):
        candidates = [m for m in images if labels_by_id.get(image_ids.get(Path(m.filename).name),set()) == {category}]
        selected.extend(candidates[round(i*(len(candidates)-1)/4)] for i in range(5))
    selected = list({m.filename:m for m in selected}.values())
    records = []
    for member in selected:
        target = OUT / Path(member.filename).name
        target.write_bytes(archive.read(member))
        image_id = image_ids.get(target.name)
        record = {'image':target.name,'source':member.filename,'bytes':target.stat().st_size,'image_id':image_id,'labels':sorted(labels_by_id.get(image_id,set()))}
        matching = [m for m in annotations if Path(m.filename).stem == Path(member.filename).stem]
        if matching:
            label = matching[0]
            label_target = OUT / Path(label.filename).name
            label_target.write_bytes(archive.read(label))
            record['annotation'] = label_target.name
        records.append(record)
    (OUT / 'manifest.json').write_text(json.dumps(records,indent=2))
    print('Extracted images:', len(records), 'annotations:', sum('annotation' in r for r in records))
