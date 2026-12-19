"""One-time copy of the existing local demo data into configured PostgreSQL."""
import os
import sqlite3
import sys
from pathlib import Path

from sqlalchemy import create_engine, inspect, text

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))
from app import Base

source = ROOT / 'helicopter.db'
url = os.environ.get('DATABASE_URL')
if not source.exists():
    raise SystemExit('Source SQLite database is missing')
if not url or not url.startswith('postgresql'):
    raise SystemExit('DATABASE_URL must point to PostgreSQL')

target = create_engine(url)
Base.metadata.create_all(target)
sqlite = sqlite3.connect(source)
sqlite.row_factory = sqlite3.Row
source_tables = {row[0] for row in sqlite.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
with target.begin() as connection:
    for table in Base.metadata.sorted_tables:
        count = connection.execute(text(f'SELECT count(*) FROM "{table.name}"')).scalar_one()
        if count:
            raise SystemExit(f'Target table {table.name} already has data. Migration stopped.')
    for table in Base.metadata.sorted_tables:
        rows = sqlite.execute(f'SELECT * FROM "{table.name}"').fetchall() if table.name in source_tables else []
        if rows:
            connection.execute(table.insert(), [dict(row) for row in rows])
        connection.execute(text(f"SELECT setval(pg_get_serial_sequence('{table.name}', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM \"{table.name}\"), 0), 1), (SELECT count(*) > 0 FROM \"{table.name}\"))"))
        print(f'{table.name}: {len(rows)} rows')
sqlite.close()
print('Migration complete')
