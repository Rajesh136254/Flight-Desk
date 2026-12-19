"""Apply the PostgreSQL schema files once, preserving existing databases."""
from pathlib import Path

import psycopg
from dotenv import dotenv_values
from sqlalchemy.engine import make_url

ROOT = Path(__file__).resolve().parents[1]
url = make_url(dotenv_values(ROOT / '.env')['DATABASE_URL'])
connection = psycopg.connect(host=url.host,port=url.port,user=url.username,password=url.password,dbname=url.database)
with connection:
    with connection.cursor() as cursor:
        cursor.execute('CREATE TABLE IF NOT EXISTS schema_migrations (version VARCHAR PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())')
        requirements = {
            '001_initial.sql':['aircraft','users','jobs','checklists','evidence','reviews','audit'],
            '002_access_and_schedule_revisions.sql':['user_credentials','schedule_revisions'],
        }
        for filename, tables in requirements.items():
            if cursor.execute('SELECT 1 FROM schema_migrations WHERE version = %s',(filename,)).fetchone():
                continue
            existing = [cursor.execute('SELECT to_regclass(%s)',(table,)).fetchone()[0] is not None for table in tables]
            if all(existing):
                print(f'Baselined existing schema: {filename}')
            elif any(existing):
                raise SystemExit(f'Partial schema for {filename}; inspect database before applying')
            else:
                cursor.execute((ROOT / 'migrations' / filename).read_text())
                print(f'Applied {filename}')
            cursor.execute('INSERT INTO schema_migrations (version) VALUES (%s)',(filename,))
connection.close()
