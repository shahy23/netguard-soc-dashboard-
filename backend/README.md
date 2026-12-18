# NetGuard offline-analysis backend

A Python (FastAPI) server that turns uploaded `.pcap` / `.pcapng` files into flows, model
predictions and alerts for the dashboard. It listens on **127.0.0.1:8091**, so only this PC can
reach it and it doesn't clash with the existing NetGuard service on 8090.

The work is split into phases; see [docs/PHASES.md](docs/PHASES.md) for what each one adds and how it is checked.

## First-time setup (Windows)

```
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
copy .env.example .env        (then edit the paths in .env if needed)
```

## Run

```
.venv\Scripts\python -m app
```

Then open <http://127.0.0.1:8091/health>. Interactive API docs: <http://127.0.0.1:8091/docs>.

On startup the server creates `data\` (database, captures, work folders) and `logs\`, and upgrades
the database to the latest schema automatically.

## Test

```
.venv\Scripts\python -m pytest
```

Tests use temporary folders; they never touch `data\netguard.db`.

## Layout

| Path | What it is |
|---|---|
| `app/config.py` | Settings from `.env` (prefix `NG_`) |
| `app/logging_setup.py` | Rotating `logs\backend.log` and `logs\errors.log` |
| `app/db.py`, `app/models.py` | SQLite through SQLAlchemy; all tables |
| `alembic/` | Database migrations |
| `app/errors.py` | One error format: `{"error": {"code", "message", "details"}}` |
| `app/api/` | Endpoints, one file per page/area |
| `tests/` | pytest suite |

## Changing the database

Edit `app/models.py`, then:

```
.venv\Scripts\alembic revision --autogenerate -m "what changed"
```

Review the new file in `alembic\versions\`. `tests/test_database.py::test_migration_matches_models`
fails if a model change has no migration.
