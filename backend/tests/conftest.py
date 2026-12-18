"""Every test gets its own temporary data and log folders, so the real data\\netguard.db is never touched."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture
def settings(tmp_path) -> Settings:
    # _env_file=None: ignore backend\.env so tests don't depend on the developer's machine.
    return Settings(_env_file=None, data_dir=tmp_path / "data", log_dir=tmp_path / "logs")


@pytest.fixture
def client(settings) -> TestClient:
    with TestClient(create_app(settings)) as test_client:   # "with" runs startup: dirs, logging, migrations
        yield test_client


@pytest.fixture
def db(client):
    """A session on the same database the client's app uses."""
    session = client.app.state.session_factory()
    try:
        yield session
    finally:
        session.close()
