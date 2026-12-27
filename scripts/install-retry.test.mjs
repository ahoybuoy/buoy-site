import test from "node:test";
import assert from "node:assert/strict";
import { isLocalInstallFailure } from "./install-retry.mjs";

test("a missing or unexecutable npm cannot be repaired by a registry retry", () => {
  for (const code of ["ENOENT", "ENOTDIR", "EACCES"]) {
    assert.equal(isLocalInstallFailure({ syscall: "spawn npm", code }), true);
  }
});

test("recognizes npm filesystem errors on both old and new clients", () => {
  assert.equal(isLocalInstallFailure({ code: 1, stderr: "npm ERR! code EROFS\r\nnpm ERR! syscall open" }), true);
  assert.equal(isLocalInstallFailure({ code: 1, stderr: "npm warn stale\nnpm error code EACCES\n" }), true);
});

test("registry, transport, unknown and ambiguous errors remain retryable", () => {
  for (const code of ["E404", "ETIMEDOUT", "ECONNRESET", "EAI_AGAIN", "ENOENT"]) {
    assert.equal(isLocalInstallFailure({ code: 1, stderr: "npm error code " + code }), false);
  }
  assert.equal(isLocalInstallFailure({ code: "ENOENT", syscall: "open" }), false);
  assert.equal(isLocalInstallFailure({ code: "EAGAIN", syscall: "spawn npm" }), false);
  assert.equal(isLocalInstallFailure({ stderr: "npm warn previous EACCES\nnpm error code E404" }), false);
  assert.equal(isLocalInstallFailure(new Error("unknown")), false);
});
