# Flight Desk demonstration MVP

This project implements a fictional helicopter scheduled inspection workflow. It runs React and TypeScript on the frontend and FastAPI with SQLAlchemy on the backend. The local `.env` connects the app to the PostgreSQL 18 server at `127.0.0.1:5432`, using the `helicopter_inspection_mvp` database. The two aircraft and their related demo records were migrated from SQLite and verified through the API.

## Deploy separate services to Render

Create a **Web Service** for the backend with the repository root as its Root Directory, build command `pip install -r requirements.txt`, and start command `uvicorn app:app --app-dir backend --host 0.0.0.0 --port $PORT`. Set `DATABASE_URL` to the Neon connection string and `FRONTEND_ORIGIN` to the exact deployed frontend origin, such as `https://flight-desk-ui.onrender.com`. Standard Neon `postgresql://` and `postgres://` URLs are normalized to the installed Psycopg 3 driver.

Create a **Static Site** for the frontend with Root Directory `frontend`, build command `npm ci && npm run build`, and Publish Directory `dist`. Set `VITE_API_URL` to the backend origin only, such as `https://flight-desk-api.onrender.com` (no trailing slash and no `/api`). This value is injected during the frontend build, so redeploy after changing it. The API helper defaults to same-origin `/api` for local or combined-service deployment.

For a demo deployment that should create sample aircraft, plans, and shared demo accounts on first startup, set `SEED_DEMO_DATA=true` on the backend service. Seeding runs only when the database has no users; subsequent restarts retain existing data. The seeded passwords are public demo credentials, so do not enable this on a production deployment.

## Start locally

Install Python 3.10+ and Node 18+. From this folder:

```powershell
python -m pip install -r requirements.txt
python scripts/create_database.py
python scripts/apply_migrations.py
python backend/seed.py
cd frontend
npm install
npm run build
```

In a second terminal from the project folder:

```powershell
python -m uvicorn app:app --app-dir backend --reload
```

Open http://localhost:8000. The backend loads `.env` automatically and serves the built frontend. Sign in with one of the fictional demonstration accounts listed below. Passwords are stored as bcrypt hashes and the Shop Incharge can create additional role-based accounts. Versioned PostgreSQL schema files are in `migrations/`. `scripts/apply_migrations.py` records applied versions and baselines tables already created in this project. `scripts/migrate_sqlite_to_postgres.py` copies an existing SQLite demo database into an empty PostgreSQL database and refuses to overwrite populated tables. On this computer, the PostgreSQL demo database is already populated, so the seed command reports `Already seeded` and exits.

| Role | Account name | Demonstration password |
| --- | --- | --- |
| Shop Incharge | Alex Morgan | AdminDemo2026! |
| Technician | Sam Rivera | TechDemo2026! |
| QA inspector | Jordan Lee | QaDemo2026! |
| Developer | Dev Analyst | DevDemo2026! |

For an existing database seeded before password sign-in was added, run `python scripts/initialize_demo_logins.py` once.

## Try the workflow

The **Aircraft** page holds each aircraft, its programme and current flight hours. The **Maintenance plans** page combines the due interval with the task list for that interval. Creating a task-list revision does not change jobs that are already open; new jobs use the latest revision for their plan.

Sign in as the Shop Incharge to manage aircraft, maintenance plans and QA assignments. New maintenance plans offer 200, 400, 600 and 1,000 flight-hour intervals, plus custom flight-hour and calendar intervals. Sign in as the technician, upload the required component photos, add any checklist comments, review the AI draft and return the completed inspection to the Shop Incharge. The Shop Incharge assigns an available QA reviewer. QA reviews the photos, AI observations and technician comments, then approves, rejects, or returns it for reinspection with instructions and a selected technician. The technician completes the requested changes and sends the next submission directly back to that QA reviewer. Open the PDF report from the inspection. Older demo jobs can still show manual tasks because they retain the checklist version they were created with.

Image analysis checks file format, resolution and contrast. Set `OPENAI_API_KEY` and optionally `AI_MODEL` and `AI_API_URL` for structured vision observations. Without a provider, the result says **Unable to determine** and needs human review.

**Flight Desk Agent** uses the configured AI provider (`AI_API_KEY`, `GROQ_API_KEY`, `OPENAI_API_KEY`, or `GEMINI_API_KEY`) to answer questions using the signed-in user's role-visible inspection context. The user's message and that context are sent to the configured provider. Shop Incharge users may receive proposals to raise an inspection or assign a technician or QA reviewer; each proposal is validated by the backend and requires explicit confirmation before the existing audited API action runs. The Agent does not approve inspections, replace physical inspection, or provide maintenance instructions. Without an AI provider key, the Agent is unavailable.

### Demo visual references and model failover

`backend/reference_docs/DEMO_Visual_Reference.md` and `demo_visual_reference.json` provide fictional, clearly labeled demo-only text references. When an AI finding matches a demo category such as corrosion-like appearance, material separation, cracking, hardware, or leakage, the finding shows the demo suggestion and source title. These are not maintenance instructions and must be replaced with operator-approved documents before operational use. `Screenshot_5.png` can demonstrate the material-separation category; it is a material sample, not a confirmed aircraft part. The other supplied photos may produce no finding and therefore no matched reference.

The vision caller tries the configured primary provider first (`AI_API_URL`, `AI_MODEL`, and its API key), then optionally tries Gemini if `GEMINI_API_KEY` is set. Suggested Gemini defaults are `GEMINI_MODEL=gemini-3.5-flash-lite` and the OpenAI-compatible API URL in `.env.example`. Free-tier access depends on the provider account/project and its current quotas; fallback does not guarantee availability or free usage. If both fail, the saved result says analysis could not be completed and requires human review.

Photo uploads trigger vision analysis automatically when the provider is configured. Set `human_required: false` and `photo_required: true` on a checklist task that can be evaluated from photos. Set `measurement_required: true` for a measurement and retain `human_required: true` where a separate physical result is required. Existing checklist versions default to requiring human input when that setting is missing.

Flight Desk checks the outstanding evidence after each photo upload or physical evidence entry. It generates a draft PDF when evidence is complete. The technician reviews it and returns the first submission to the Shop Incharge; after a QA reinspection, the technician sends the updated submission directly back to QA. In **Maintenance plans**, choose a plan, create a task-list revision and upload an `.xlsx` workbook using the downloadable Flight Desk template. The template has `Component`, `Task Description`, `Approved Reference` and `Evidence Type` columns. Preview the imported rows, replace or append to the draft, then save the revision. Existing plan intervals and open inspections are preserved. New demonstration jobs use the photo-only checklist published by `scripts/publish_demo_visual_review.py`. Existing jobs retain their checklist version. Potential defects and inconclusive model observations appear as flags for QA. Each QA decision updates the PDF. Open **Reports** to retrieve it.

Technicians see only inspections assigned to them. QA sees inspections submitted for QA that are unassigned or assigned to that QA reviewer, plus inspections for which that reviewer has already recorded a decision. The Shop Incharge can assign or change the QA reviewer from the inspection detail. QA reinspection instructions and checklist-level technician comments are included in the audit trail and report.

## Dataset experiment

```powershell
python scripts/download_mfgnet.py
python scripts/render_mfgnet.py
python scripts/evaluate_gear_defects.py
python scripts/download_gid.py
python scripts/evaluate_gid.py
python -m pytest -q
cd frontend
npm test
```

These are research-only scripts for image/model experiments; they are not aircraft models, maintenance rules or approved task-card data. Read [DATASETS.md](DATASETS.md) for provenance and licence terms. The AI Dataset Testing page was removed from the app navigation so it is not confused with maintenance setup.

The PostgreSQL demo database also contains one approved fictional inspection with a clearly labelled synthetic image, a QA decision and a generated PDF. Another inspection remains due and has an incomplete example PDF. Run `python scripts/seed_completed_example.py` and `python scripts/create_due_report.py` after a fresh seed to recreate both examples through the normal API. The synthetic image is demonstration evidence only.

## Scope and current limits

Seeded schedules and checklists are fictional and illustrative. The MFGNet model is trained on synthetic gear meshes. The GID experiment uses non-commercial research photographs and has only three held-out test images. Neither experiment is a validated helicopter inspection model. Database tables are created on backend startup. Token expiry, password reset and production identity integration remain necessary before operational deployment.
