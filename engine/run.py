"""Start the UNI Advisors engine.

    run.py              run (the Mac's background service runs it with --service)
    run.py pair CODE    link a fresh install to the desk; the installer does this
    run.py --once       one tick, then stop (for checking an install)
"""

import logging
import sys
from logging.handlers import RotatingFileHandler

from uni import local

if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["pair"] and len(args) == 2:
        from uni.pairing import pair

        sys.exit(pair(args[1]))

    fmt = "%(asctime)s %(name)s %(levelname)s %(message)s"
    if "--service" in args:
        # In the background, log to a file that never grows past about 6 MB.
        handler = RotatingFileHandler(local.data_dir() / "engine.log", maxBytes=2_000_000, backupCount=2)
        handler.setFormatter(logging.Formatter(fmt))
        logging.basicConfig(level=logging.INFO, handlers=[handler])
    else:
        logging.basicConfig(level=logging.INFO, format=fmt)

    from uni.config import Config
    from uni.worker import Worker

    Worker(Config.load()).run_forever(once="--once" in args)
