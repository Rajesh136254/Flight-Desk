
CREATE TABLE aircraft (
	id SERIAL NOT NULL, 
	registration VARCHAR NOT NULL, 
	manufacturer VARCHAR NOT NULL, 
	model VARCHAR NOT NULL, 
	serial VARCHAR NOT NULL, 
	programme VARCHAR NOT NULL, 
	hours NUMERIC(10, 1) NOT NULL, 
	updated_at VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (registration)
)

;\n\n
CREATE TABLE schedules (
	id SERIAL NOT NULL, 
	programme VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	interval_hours NUMERIC(10, 1), 
	interval_days INTEGER, 
	warning_hours NUMERIC(10, 1), 
	warning_days INTEGER, 
	revision INTEGER, 
	effective_at VARCHAR NOT NULL, 
	PRIMARY KEY (id)
)

;\n\n
CREATE TABLE users (
	id SERIAL NOT NULL, 
	name VARCHAR NOT NULL, 
	role VARCHAR NOT NULL, 
	token VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (token)
)

;\n\n
CREATE TABLE audit (
	id SERIAL NOT NULL, 
	user_id INTEGER NOT NULL, 
	action VARCHAR NOT NULL, 
	entity VARCHAR NOT NULL, 
	entity_id INTEGER NOT NULL, 
	detail TEXT NOT NULL, 
	created_at VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
)

;\n\n
CREATE TABLE checklists (
	id SERIAL NOT NULL, 
	schedule_id INTEGER NOT NULL, 
	version INTEGER NOT NULL, 
	source VARCHAR NOT NULL, 
	tasks_json TEXT NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(schedule_id) REFERENCES schedules (id)
)

;\n\n
CREATE TABLE hour_records (
	id SERIAL NOT NULL, 
	aircraft_id INTEGER NOT NULL, 
	hours NUMERIC(10, 1) NOT NULL, 
	recorded_at VARCHAR NOT NULL, 
	user_id INTEGER NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(aircraft_id) REFERENCES aircraft (id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
)

;\n\n
CREATE TABLE jobs (
	id SERIAL NOT NULL, 
	aircraft_id INTEGER NOT NULL, 
	schedule_id INTEGER NOT NULL, 
	checklist_id INTEGER NOT NULL, 
	technician_id INTEGER, 
	status VARCHAR NOT NULL, 
	due_hours NUMERIC(10, 1), 
	due_date VARCHAR, 
	hours_at_open NUMERIC(10, 1) NOT NULL, 
	created_at VARCHAR NOT NULL, 
	completed_at VARCHAR, 
	PRIMARY KEY (id), 
	FOREIGN KEY(aircraft_id) REFERENCES aircraft (id), 
	FOREIGN KEY(schedule_id) REFERENCES schedules (id), 
	FOREIGN KEY(checklist_id) REFERENCES checklists (id), 
	FOREIGN KEY(technician_id) REFERENCES users (id)
)

;\n\n
CREATE TABLE evidence (
	id SERIAL NOT NULL, 
	job_id INTEGER NOT NULL, 
	task_key VARCHAR NOT NULL, 
	filename VARCHAR NOT NULL, 
	uploaded_at VARCHAR NOT NULL, 
	analysis_json TEXT NOT NULL, 
	reviewed INTEGER, 
	PRIMARY KEY (id), 
	FOREIGN KEY(job_id) REFERENCES jobs (id)
)

;\n\n
CREATE TABLE reviews (
	id SERIAL NOT NULL, 
	job_id INTEGER NOT NULL, 
	user_id INTEGER NOT NULL, 
	decision VARCHAR NOT NULL, 
	comments TEXT NOT NULL, 
	created_at VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(job_id) REFERENCES jobs (id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
)

;\n\n
CREATE TABLE task_results (
	id SERIAL NOT NULL, 
	job_id INTEGER NOT NULL, 
	task_key VARCHAR NOT NULL, 
	outcome VARCHAR, 
	comments TEXT, 
	measurement_value VARCHAR, 
	measurement_unit VARCHAR, 
	instrument_id VARCHAR, 
	calibration_status VARCHAR, 
	PRIMARY KEY (id), 
	FOREIGN KEY(job_id) REFERENCES jobs (id)
)

;