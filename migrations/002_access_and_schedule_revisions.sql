
CREATE TABLE user_credentials (
	user_id INTEGER NOT NULL, 
	password_hash VARCHAR NOT NULL, 
	PRIMARY KEY (user_id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
)

;\n\n
CREATE TABLE schedule_revisions (
	id SERIAL NOT NULL, 
	schedule_id INTEGER NOT NULL, 
	revision INTEGER NOT NULL, 
	snapshot_json TEXT NOT NULL, 
	changed_at VARCHAR NOT NULL, 
	user_id INTEGER NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(schedule_id) REFERENCES schedules (id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
)

;