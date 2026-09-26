"""One-time interactive Instagram login, for an engine run by hand from engine/.env.

Engines installed from the desk don't need this: the Engine page's Connect Instagram step does it, and asks
for Instagram's code in the desk. Run this on the machine and IP the engine will live on.
"""

import logging

from uni.config import Config
from uni.ig import IG

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")

if __name__ == "__main__":
    cfg = Config.load()
    if not cfg.ig_ready:
        raise SystemExit("Set IG_USERNAME and IG_PASSWORD in engine/.env first, or use Connect Instagram on the Engine page.")
    ig = IG(cfg)
    print(f"Logging in as {cfg.ig_username}" + (f" through proxy {cfg.ig_proxy.split('@')[-1]}" if cfg.ig_proxy else " with no proxy (set IG_PROXY before the first login if you can)"))
    ig.interactive_login(input)
    print(f"Saved session for user id {ig.user_id} to {ig.session_path}")
