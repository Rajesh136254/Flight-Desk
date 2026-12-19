"""Publish photo-only tasks for new inspections under the demonstration programme."""
import json
import sys
from pathlib import Path

from sqlalchemy import select

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
from app import Checklist, Schedule, SessionLocal, User, audit, latest_checklist

with SessionLocal.begin() as session:
    administrator = session.scalar(select(User).where(User.role == 'admin').order_by(User.id))
    schedules = session.scalars(select(Schedule).where(Schedule.programme == 'Demonstration programme'))
    for schedule in schedules:
        previous = latest_checklist(session, schedule.id)
        if not previous or previous.source != 'Fictional demonstration checklist, not approved':
            continue
        tasks = json.loads(previous.tasks_json)
        photo_tasks = [task for task in tasks if task['key'] in ('gearbox', 'tail')
                       and task['photo_required'] and not task['measurement_required']
                       and task.get('human_required', True)]
        if not photo_tasks:
            continue
        for task in photo_tasks:
            task['human_required'] = False
        version = Checklist(schedule_id=schedule.id, version=previous.version + 1,
                            source=previous.source, tasks_json=json.dumps(tasks))
        session.add(version)
        session.flush()
        audit(session, administrator, 'version created', 'checklist', version.id, 'Demo photo observation tasks')
        print(f'Published checklist v{version.version} for {schedule.name}')
