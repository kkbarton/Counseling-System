import test from "node:test";
import assert from "node:assert/strict";
import { formatDate } from "../lib/leave/types.ts";

test("evening approvals use the Central calendar date across UTC midnight", () => {
  assert.equal(formatDate("2026-09-17T01:30:00Z"), "9/16/2026");
  assert.equal(formatDate("2026-09-17T04:59:59Z"), "9/16/2026");
  assert.equal(formatDate("2026-09-17T05:00:00Z"), "9/17/2026");
});

test("winter approvals use Central standard time", () => {
  assert.equal(formatDate("2026-01-17T05:59:59Z"), "1/16/2026");
  assert.equal(formatDate("2026-01-17T06:00:00Z"), "1/17/2026");
});

test("leave calendar dates are not shifted by timezone conversion", () => {
  assert.equal(formatDate("2026-10-15"), "10/15/2026");
});

test("missing and invalid dates retain the placeholder", () => {
  assert.equal(formatDate(null), "\u2014");
  assert.equal(formatDate("invalid"), "\u2014");
});
