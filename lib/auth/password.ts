import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";

// Used only in local mode. With Supabase, Supabase Auth hashes passwords.
const scrypt = promisify(scryptCb) as (p: string, salt: Buffer, len: number, o: object) => Promise<Buffer>;
const OPTIONS = { N: 16384, r: 8, p: 1 };

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64, OPTIONS);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [, salt, key] = stored.split("$");
  const expected = Buffer.from(key ?? "", "base64");
  const actual = await scrypt(password, Buffer.from(salt ?? "", "base64"), 64, OPTIONS);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
