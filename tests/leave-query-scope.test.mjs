import test from "node:test";
import assert from "node:assert/strict";
import { isLocalLeaveTestIdentity } from "../lib/leave/local-test-policy.ts";
import {
  HR_WORKFLOW_STATUSES,
  SUPERVISOR_ACTION_STATUS,
  myLeaveEmployeeId,
  supervisorQueueScope,
} from "../lib/leave/query-scope.ts";

test("local leave elevation is restricted to kbarton in development", () => {
  assert.equal(isLocalLeaveTestIdentity("development", "kbarton@anc.edu"), true);
  assert.equal(isLocalLeaveTestIdentity("production", "kbarton@anc.edu"), false);
  assert.equal(isLocalLeaveTestIdentity("test", "kbarton@anc.edu"), false);
  assert.equal(isLocalLeaveTestIdentity("development", "employee@anc.edu"), false);
});

test("My Leave always scopes the query to the authenticated employee", () => {
  const kenId = "ken-barton-id";
  const justinId = "justin-branch-id";

  assert.equal(myLeaveEmployeeId(kenId), kenId);
  assert.notEqual(myLeaveEmployeeId(kenId), justinId);
});

test("normal supervisor scope preserves the real submitted supervisor assignment", () => {
  assert.deepEqual(supervisorQueueScope(false, "assigned-supervisor-id"), {
    status: null,
    supervisorId: "assigned-supervisor-id",
  });
});

test("local supervisor scope broadens employees but only shows actionable requests", () => {
  assert.deepEqual(supervisorQueueScope(true, "ken-barton-id"), {
    status: SUPERVISOR_ACTION_STATUS,
    supervisorId: null,
  });
});

test("HR workflow states include review, decision, and processing queues", () => {
  assert.deepEqual([...HR_WORKFLOW_STATUSES], [
    "pending_hr_review",
    "hr_approved",
    "hr_denied",
    "processed",
  ]);
});
