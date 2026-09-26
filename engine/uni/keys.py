"""The engine's own key pair.

The desk encrypts the proxy and the Instagram login to the public half before they leave the browser, so
only this engine can read them: not the database, not anyone on the team. RSA-OAEP (SHA-256) wraps a
one-time AES-256-GCM key; the browser side is src/lib/seal.ts.
"""

from __future__ import annotations

import base64
import json
import os

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from . import local

KEY_FILE = "engine_key.pem"


def private_key() -> rsa.RSAPrivateKey:
    path = local.data_dir() / KEY_FILE
    if path.exists():
        key = serialization.load_pem_private_key(path.read_bytes(), password=None)
        assert isinstance(key, rsa.RSAPrivateKey)
        return key
    key = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    pem = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "wb") as f:
        f.write(pem)
    return key


def public_key_b64() -> str:
    """SPKI, base64: what WebCrypto's importKey("spki") takes."""
    der = private_key().public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    return base64.b64encode(der).decode()


def open_sealed(text: str) -> dict:
    """Decrypt what the desk sealed for this engine: {"v": 1, "k": wrapped key, "iv": ..., "d": ciphertext}."""
    box = json.loads(text)
    if box.get("v") != 1:
        raise ValueError("unknown sealed format")
    b = lambda s: base64.b64decode(s)  # noqa: E731
    aes_key = private_key().decrypt(b(box["k"]), padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None))
    plain = AESGCM(aes_key).decrypt(b(box["iv"]), b(box["d"]), None)
    return json.loads(plain)
