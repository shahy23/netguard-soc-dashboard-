"""python -m app  starts the server on NG_HOST:NG_PORT (127.0.0.1:8091 by default)."""
import uvicorn

from .config import get_settings
from .main import create_app


def main() -> None:
    settings = get_settings()
    # log_config=None: keep our rotating log files instead of uvicorn's own logging setup.
    uvicorn.run(create_app(settings), host=settings.host, port=settings.port, log_config=None)


if __name__ == "__main__":
    main()
