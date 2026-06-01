import { createHmac } from "crypto";

const JWT_SECRET = process.env.JWT_SECRET ?? "luxe_super_secret_jwt_key_change_in_production";
const JWT_EXPIRY = 7 * 24 * 60 * 60; // 7 days in seconds

function base64urlEncode(buf: Buffer | string): string {
  const b = typeof buf === "string" ? Buffer.from(buf) : buf;
  return b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

function base64urlDecode(str: string): string {
  const padded = str + "===".slice((str.length + 3) % 4);
  return Buffer.from(padded.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString();
}

export interface JWTPayload {
  id: number;
  email: string;
  role: string;
  fullName: string;
  exp?: number;
}

export function signJWT(payload: Omit<JWTPayload, "exp">): string {
  const header = base64urlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64urlEncode(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + JWT_EXPIRY }));
  const sig = base64urlEncode(
    createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest()
  );
  return `${header}.${body}.${sig}`;
}

export function verifyJWT(token: string): JWTPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expected = base64urlEncode(
      createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest()
    );
    if (expected !== sig) return null;
    const payload = JSON.parse(base64urlDecode(body)) as JWTPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
