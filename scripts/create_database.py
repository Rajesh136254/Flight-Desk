from pathlib import Path
import psycopg
from dotenv import dotenv_values
from sqlalchemy.engine import make_url

root = Path(__file__).resolve().parents[1]
url = make_url(dotenv_values(root / '.env')['DATABASE_URL'])
with psycopg.connect(host=url.host, port=url.port, user=url.username, password=url.password, dbname='postgres', autocommit=True) as connection:
    exists = connection.execute('SELECT 1 FROM pg_database WHERE datname = %s', (url.database,)).fetchone()
    if not exists:
        connection.execute(f'CREATE DATABASE "{url.database}"')
print(f'Database {url.database} is ready')
