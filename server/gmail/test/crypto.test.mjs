import assert from "node:assert/strict";
import test from "node:test";
import crypto from "node:crypto";
import { decryptSecret, encryptSecret, parseEncryptionKey, sha256Hex, timingSafeEqualString } from "../src/crypto.mjs";
import { createLogger } from "../src/logger.mjs";

test("encryptSecret/decryptSecret round-trips with AES-256-GCM and enforces AAD & key", () => {
  const keyHex = crypto.randomBytes(32).toString("hex");
  const key = parseEncryptionKey(keyHex);
  const wrongKey = parseEncryptionKey(crypto.randomBytes(32).toString("base64"));

  const envelope = encryptSecret("synthetic-refresh-token-value", key, {
    keyVersion: 2,
    aad: "wealthtracker:gmail-refresh-token:uid-1",
  });

  assert.equal(envelope.alg, "aes-256-gcm");
  assert.equal(envelope.keyVersion, 2);
  assert.notEqual(envelope.ciphertext, "synthetic-refresh-token-value");

  const decrypted = decryptSecret(envelope, key, {
    aad: "wealthtracker:gmail-refresh-token:uid-1",
  });
  assert.equal(decrypted, "synthetic-refresh-token-value");

  assert.throws(() => decryptSecret(envelope, wrongKey, { aad: "wealthtracker:gmail-refresh-token:uid-1" }));
  assert.throws(() => decryptSecret(envelope, key, { aad: "wealthtracker:gmail-refresh-token:uid-2" }));
  assert.throws(() => decryptSecret({ ...envelope, tag: crypto.randomBytes(16).toString("base64url") }, key, {
    aad: "wealthtracker:gmail-refresh-token:uid-1",
  }));
});

test("parseEncryptionKey rejects wrong-length keys", () => {
  assert.throws(() => parseEncryptionKey(""));
  assert.throws(() => parseEncryptionKey("short"));
  assert.throws(() => parseEncryptionKey(crypto.randomBytes(16).toString("hex")));
});

test("sha256Hex and timingSafeEqualString behave deterministically", () => {
  assert.equal(sha256Hex("msg-1"), sha256Hex("msg-1"));
  assert.notEqual(sha256Hex("msg-1"), sha256Hex("msg-2"));
  assert.equal(timingSafeEqualString("secret-token-1234", "secret-token-1234"), true);
  assert.equal(timingSafeEqualString("secret-token-1234", "secret-token-1235"), false);
  assert.equal(timingSafeEqualString("short", "longer-secret"), false);
});

test("logger redacts emails, secrets, long text, and drops non-allowlisted fields", () => {
  const lines = [];
  const logger = createLogger(line => lines.push(JSON.parse(line)));
  logger.info({
    event: "sync_finished",
    status: "succeeded",
    code: "owner@example.com",
    refreshToken: "DO_NOT_LOG",
    emailBody: "Rs 5000 debited",
    subject: "Alert",
    messagesScanned: 3,
    duplicatesSkipped: 1,
  });
  assert.equal(lines.length, 1);
  assert.equal(lines[0].event, "sync_finished");
  assert.equal(lines[0].code, "[redacted]");
  assert.equal(lines[0].messagesScanned, 3);
  assert.equal(lines[0].duplicatesSkipped, 1);
  assert.equal("refreshToken" in lines[0], false);
  assert.equal("emailBody" in lines[0], false);
  assert.equal("subject" in lines[0], false);
});
