"""The FastAPI application. Start it with:  python -m app"""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from . import __version__
from .api import health, settings as settings_api
from .config import Settings, get_settings
from .db import make_engine, make_session_factory
from .errors import install_error_handlers
from .logging_setup import setup_logging
from .migrations import head_revision, upgrade_to_head

log = logging.getLogger("app")


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        settings.ensure_dirs()
        setup_logging(settings)
        upgrade_to_head(settings)
        engine = make_engine(settings)
        app.state.settings = settings
        app.state.engine = engine
        app.state.session_factory = make_session_factory(engine)
        app.state.head_revision = head_revision(settings)
        log.info("NetGuard backend %s ready on %s:%s, database %s", __version__, settings.host,
                 settings.port, settings.db_path)
        yield
        engine.dispose()
        log.info("NetGuard backend stopped")

    app = FastAPI(title="NetGuard offline-analysis backend", version=__version__, lifespan=lifespan)
    install_error_handlers(app)
    app.include_router(health.router)
    app.include_router(settings_api.router)
    return app
