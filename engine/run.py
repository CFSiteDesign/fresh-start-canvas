"""Start the UNI Advisors engine."""

import logging

from uni.config import Config
from uni.worker import Worker

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")

if __name__ == "__main__":
    Worker(Config.load()).run_forever()
