import test from "node:test";
import assert from "node:assert/strict";
import { safeNextPath } from "../lib/auth/safe-next-path.ts";

test("accepts same-site application paths", () => {
  assert.equal(safeNextPath("/leave"), "/leave");
  assert.equal(safeNextPath("/leave/new?from=dashboard"), "/leave/new?from=dashboard");
  assert.equal(safeNextPath("/counseling"), "/counseling");
});

test("defaults to leave when no return path is supplied", () => {
  assert.equal(safeNextPath(null), "/leave");
  assert.equal(safeNextPath(""), "/leave");
});

test("rejects external and protocol-relative destinations", () => {
  for (const value of [
    "https://example.com",
    "http://example.com",
    "//example.com",
    "javascript:alert(1)",
    "/\\example.com",
    "\\\\example.com",
  ]) {
    assert.equal(safeNextPath(value), "/leave");
  }
});
