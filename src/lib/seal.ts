// Seals details for the engine (the proxy, the Instagram login, Instagram's code) before they leave the
// browser, to the engine's own public key. Only the engine on the Mac can open them (engine/uni/keys.py):
// not the database, not anyone on the team. RSA-OAEP (SHA-256) wraps a one-time AES-256-GCM key.

const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf instanceof Uint8Array ? buf : new Uint8Array(buf))));

export async function sealForEngine(publicKeyB64: string, details: Record<string, unknown>): Promise<string> {
  const spki = Uint8Array.from(atob(publicKeyB64), (c) => c.charCodeAt(0));
  const rsa = await crypto.subtle.importKey("spki", spki, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
  const aes = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(JSON.stringify(details)));
  const wrapped = await crypto.subtle.encrypt({ name: "RSA-OAEP" }, rsa, await crypto.subtle.exportKey("raw", aes));
  return JSON.stringify({ v: 1, k: b64(wrapped), iv: b64(iv), d: b64(data) });
}
