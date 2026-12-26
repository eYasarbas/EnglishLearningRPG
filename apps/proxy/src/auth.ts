const encoder = new TextEncoder();

async function sign(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compares signatures, so the time taken says nothing about the values. */
export async function sameText(secret: string, a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sign(secret, a), sign(secret, b)]);
  let difference = 0;
  for (let i = 0; i < x.length; i++) difference |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return difference === 0;
}

export async function createToken(secret: string, version: string): Promise<string> {
  const body = `${version}.${crypto.randomUUID()}`;
  return `${body}.${await sign(secret, body)}`;
}

export async function isValidToken(secret: string, version: string, token: string): Promise<boolean> {
  const cut = token.lastIndexOf(".");
  if (cut < 0 || !token.startsWith(`${version}.`)) return false;
  return sameText(secret, token.slice(cut + 1), await sign(secret, token.slice(0, cut)));
}
