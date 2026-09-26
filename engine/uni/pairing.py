"""`run.py pair CODE`: the installer's last step. Links this engine to the desk with the one-time code from
the Engine page, and keeps the engine's own desk login in data/engine.json."""

from __future__ import annotations

import requests

from . import keys, local


def pair(code: str) -> int:
    desk = local.desk()
    if not desk["url"]:
        print("The desk's address is missing from this install. Get a new command on the Engine page.")
        return 1
    machine = local.machine_name()
    try:
        r = requests.post(
            f"{desk['url']}/functions/v1/engine-pair",
            json={"action": "pair", "code": code, "machine": machine, "public_key": keys.public_key_b64(), "version": local.version()},
            headers={"apikey": desk["key"]},
            timeout=45,
        )
        body = r.json()
    except (requests.RequestException, ValueError) as e:
        print(f"Couldn't reach the desk ({type(e).__name__}). Check the internet connection.")
        return 1
    if r.status_code != 200 or not body.get("email") or not body.get("password"):
        print(body.get("error") or f"The desk said no ({r.status_code}).")
        return 1
    local.save(email=body["email"], password=body["password"], machine=machine)
    print(f"Connected to the desk as {machine}.")
    return 0
