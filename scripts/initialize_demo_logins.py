"""One-time password setup for the four existing fictional demo accounts."""
import sys
import uuid
from pathlib import Path

import bcrypt
from sqlalchemy import select

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))
from app import SessionLocal, User, UserCredential

passwords = {
    'Alex Morgan':'AdminDemo2026!',
    'Sam Rivera':'TechDemo2026!',
    'Jordan Lee':'QaDemo2026!',
    'Dev Analyst':'DevDemo2026!',
}
with SessionLocal() as session:
    for account in session.scalars(select(User)):
        if account.name in passwords and not session.get(UserCredential,account.id):
            account.token = uuid.uuid4().hex
            session.add(UserCredential(user_id=account.id,password_hash=bcrypt.hashpw(passwords[account.name].encode(),bcrypt.gensalt()).decode()))
    session.commit()
print('Demo sign-in credentials initialized')
