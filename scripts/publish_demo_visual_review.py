"""Publish a fictional photo-only checklist for new demonstration jobs."""
import json
import sys
from pathlib import Path

from sqlalchemy import select

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
from app import Checklist, Schedule, SessionLocal, User, audit, latest_checklist

DEMO_SOURCE = 'Fictional demonstration checklist, not approved'
VISUAL_SOURCE = 'Fictional photo review demonstration, not approved for maintenance'

with SessionLocal.begin() as session:
    admin = session.scalar(select(User).where(User.role == 'admin').order_by(User.id))
    schedules = session.scalars(select(Schedule).where(Schedule.programme == 'Demonstration programme'))
    for schedule in schedules:
        latest = latest_checklist(session, schedule.id)
        if not latest or latest.source != DEMO_SOURCE:
            continue
        visual_tasks = []
        for task in json.loads(latest.tasks_json):
            if task['key'] not in ('gearbox', 'rotor', 'tail') or task['measurement_required']:
                continue
            visual_tasks.append({**task, 'photo_required': True, 'human_required': False,
                                 'description': 'Upload a clear photo for an AI draft of visible observations.'})
        if not visual_tasks:
            continue
        checklist = Checklist(schedule_id=schedule.id, version=latest.version + 1,
                              source=VISUAL_SOURCE, tasks_json=json.dumps(visual_tasks))
        session.add(checklist)
        session.flush()
        audit(session, admin, 'version created', 'checklist', checklist.id, VISUAL_SOURCE)
        print(f'{schedule.name}: published visual checklist version {checklist.version}')
