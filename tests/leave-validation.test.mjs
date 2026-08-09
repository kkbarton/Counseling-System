import test from "node:test";
import assert from "node:assert/strict";
import { validateReview, validateSubmission } from "../lib/leave/validation.ts";

const validSubmission = {
  leaveTypeId: "550e8400-e29b-41d4-a716-446655440000",
  startDate: "2026-08-10",
  endDate: "2026-08-10",
  hours: 8,
  comments: "Appointment",
};

test("accepts a valid single-day leave request", () => {
  assert.equal(validateSubmission(validSubmission).ok, true);
});

test("rejects an end date before the start date", () => {
  const result = validateSubmission({ ...validSubmission, endDate: "2026-08-09" });
  assert.equal(result.ok, false);
});

test("rejects zero, negative, excessive, and over-precision hours", () => {
  for (const hours of [0, -1, 744.01, 1.001]) {
    assert.equal(validateSubmission({ ...validSubmission, hours }).ok, false);
  }
});

test("rejects invalid leave type identifiers and impossible dates", () => {
  assert.equal(validateSubmission({ ...validSubmission, leaveTypeId: "other-employee" }).ok, false);
  assert.equal(validateSubmission({ ...validSubmission, startDate: "2026-02-30" }).ok, false);
});

test("allows only the workflow actions supplied by the server route", () => {
  assert.equal(validateReview({ action: "approved" }, ["approved", "denied"]).ok, true);
  assert.equal(validateReview({ action: "processed" }, ["approved", "denied"]).ok, false);
  assert.equal(validateReview({ action: "hr_approved" }, ["approved", "denied", "processed"]).ok, false);
});

test("rejects comments longer than the database contract", () => {
  assert.equal(validateSubmission({ ...validSubmission, comments: "x".repeat(4001) }).ok, false);
  assert.equal(validateReview({ action: "approved", comments: "x".repeat(4001) }, ["approved"]).ok, false);
});
