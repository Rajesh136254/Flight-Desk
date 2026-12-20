import json
import uuid
import bcrypt
from datetime import timedelta
from sqlalchemy import select
from app import Aircraft, Checklist, HourRecord, Job, Schedule, SessionLocal, User, UserCredential, now, recalculate

DEMO_PASSWORDS = {
    'Alex Morgan': 'AdminDemo2026!',
    'Sam Rivera': 'TechDemo2026!',
    'Jordan Lee': 'QaDemo2026!',
    'Dev Analyst': 'DevDemo2026!',
}

def ensure_demo_credentials(db):
    for account in db.scalars(select(User)):
        password = DEMO_PASSWORDS.get(account.name)
        if password and not db.get(UserCredential, account.id):
            account.token = uuid.uuid4().hex
            db.add(UserCredential(user_id=account.id, password_hash=bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()))

def seed_demo_data():
    with SessionLocal() as db:
        if db.scalar(select(User)):
            ensure_demo_credentials(db)
            db.commit()
            return False
        users = [User(name='Alex Morgan', role='admin', token=uuid.uuid4().hex), User(name='Sam Rivera', role='technician', token=uuid.uuid4().hex), User(name='Jordan Lee', role='qa', token=uuid.uuid4().hex)]
        db.add_all(users); db.flush()
        for account, password in zip(users, ('AdminDemo2026!','TechDemo2026!','QaDemo2026!')):
            db.add(UserCredential(user_id=account.id, password_hash=bcrypt.hashpw(password.encode(),bcrypt.gensalt()).decode()))
        for registration, model, hours in [('DEMO-H001','HX-1',19), ('DEMO-H002','HX-2',31)]:
            aircraft = Aircraft(registration=registration, manufacturer='Fictional Rotorworks', model=model, serial='SIM-'+registration, programme='Demonstration programme', hours=hours, updated_at=now())
            db.add(aircraft); db.flush(); db.add(HourRecord(aircraft_id=aircraft.id, hours=hours, recorded_at=now(), user_id=users[0].id))
        for interval in (200,400,600,1000):
            schedule = Schedule(programme='Demonstration programme', name=f'{interval}-hour demonstration inspection', interval_hours=interval, warning_hours=5, effective_at=now())
            db.add(schedule); db.flush()
            tasks = [
                {'key':'gearbox','component':'Main gearbox area','description':'Record visible external condition and any observed leakage.', 'reference':'Illustrative task — customer approved reference required','photo_required':True,'measurement_required':False,'human_required':True},
                {'key':'rotor','component':'Rotor area','description':'Record visual observations from the approved inspection procedure.', 'reference':'Illustrative task — customer approved reference required','photo_required':False,'measurement_required':False,'human_required':True},
                {'key':'measurement','component':'Configured measurement point','description':'Record the measurement specified by an authorised maintenance source.', 'reference':'Illustrative task — no acceptance limit supplied','photo_required':False,'measurement_required':True,'human_required':True},
            ]
            if interval >= 30:
                tasks.insert(1, {'key':'tail','component':'Tail assembly','description':'Record visual observations for the tail assembly.', 'reference':'Illustrative task — customer approved reference required','photo_required':True,'measurement_required':False,'human_required':True})
            db.add(Checklist(schedule_id=schedule.id, version=1, source='Fictional demonstration checklist, not approved', tasks_json=json.dumps(tasks)))
        db.flush()
        for aircraft in db.scalars(select(Aircraft)):
            recalculate(db, aircraft, users[0])
        db.commit()
        return True

if __name__ == '__main__':
    if seed_demo_data():
        print('Seeded two fictional aircraft, four schedules and three demo accounts.')
    else:
        raise SystemExit('Already seeded; missing demo credentials were initialized if needed.')
