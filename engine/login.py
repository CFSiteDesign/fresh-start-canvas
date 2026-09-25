"""One-time interactive Instagram login.

Run this on the machine and IP the engine will live on. It saves the session
and device fingerprint to data/session.json so every later run looks like the
same phone. If Instagram asks for a code it will prompt you here.
"""

import logging

from uni.config import Config
from uni.ig import IG

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")

if __name__ == "__main__":
    cfg = Config.load()
    ig = IG(cfg)
    print(f"Logging in as {cfg.ig_username}" + (f" through proxy {cfg.ig_proxy.split('@')[-1]}" if cfg.ig_proxy else " with no proxy (set IG_PROXY before the first login if you can)"))
    ig.interactive_login(input)
    print(f"Saved session for user id {ig.user_id} to {ig.session_path}")
