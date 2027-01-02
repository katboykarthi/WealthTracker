import crypto from "node:crypto";

const AES_ALG = "aes-256-gcm";
const IV_BYTES = 12;
const KEY_BYTES = 32;

export function parseEncryptionKey(raw) {
  const value = String(raw || "").trim();
  if (!value) {
    throw new Error("Encryption key is required.");
  }
  let buf;
  if (/^[0-9a-fA-F]{64}$/.test(value)) {
    buf = Buffer.from(value, "hex");
  } else {
    buf = Buffer.from(value, "base64");
  }
  if (buf.byteLength !== KEY_BYTES) {
    throw new Error("Encryption key must decode to exactly 32 bytes.");
  }
  return buf;
}

export function encryptSecret(plaintext, key, { keyVersion = 1, aad = "" } = {}) {
  if (typeof plaintext !== "string" || !plaintext) {
    throw new Error("Secret plaintext must be a non-empty string.");
  }
  if (!Buffer.isBuffer(key) || key.byteLength !== KEY_BYTES) {
    throw new Error("Encryption key must be a 32-byte Buffer.");
  }
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(AES_ALG, key, iv);
  if (aad) cipher.setAAD(Buffer.from(aad, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    alg: AES_ALG,
    keyVersion,
    iv: iv.toString("base64url"),
    ciphertext: ciphertext.toString("base64url"),
    tag: tag.toString("base64url"),
  };
}

export function decryptSecret(envelope, key, { aad = "" } = {}) {
  if (!envelope || envelope.alg !== AES_ALG || !envelope.iv || !envelope.ciphertext || !envelope.tag) {
    throw new Error("Invalid encrypted secret envelope.");
  }
  if (!Buffer.isBuffer(key) || key.byteLength !== KEY_BYTES) {
    throw new Error("Encryption key must be a 32-byte Buffer.");
  }
  const iv = Buffer.from(envelope.iv, "base64url");
  const ciphertext = Buffer.from(envelope.ciphertext, "base64url");
  const tag = Buffer.from(envelope.tag, "base64url");
  const decipher = crypto.createDecipheriv(AES_ALG, key, iv);
  if (aad) decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function sha256Hex(value) {
  return crypto.createHash("sha256").update(String(value), "utf8").digest("hex");
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function timingSafeEqualString(a, b) {
  const bufA = Buffer.from(String(a ?? ""), "utf8");
  const bufB = Buffer.from(String(b ?? ""), "utf8");
  if (bufA.byteLength !== bufB.byteLength) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
