import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/lib/store.js";
import { renderClientPage, renderCoachPage } from "../src/routes/pages.js";

test("dashboard renders coach OS overview", () => {
  const store = createStore();
  const html = renderCoachPage(store.getCoachDashboardData("tenant_fit"));

  assert.match(html, /Northstar Performance/);
  assert.match(html, /Sales workspace/);
  assert.match(html, /Update lead status/);
  assert.match(html, /Client portal demo/);
});

test("queue data stays isolated by tenant", () => {
  const store = createStore();
  const queue = store.getQueue("tenant_fit");
  const names = queue.map((item) => item.personName);

  assert.ok(names.includes("Alicia Reed"));
  assert.ok(!names.includes("Taylor West"));
});

test("lead intake creates a scored lead", () => {
  const store = createStore();
  const result = store.ingestLeadForm({
    tenantId: "tenant_fit",
    name: "Casey Moore",
    email: "casey@example.com",
    source: "instagram",
    goal: "Lose fat fast and start now",
    initialMessage: "I want to start ASAP and I need accountability.",
    answers: {
      primaryGoal: "lose fat",
      urgency: "start now"
    }
  });

  assert.equal(result.score.temperature, "hot");
  assert.match(result.score.suggestedNextActions[0], /Book or confirm a sales call/);
});

test("sales workspace exposes lead summaries and workflow fields", () => {
  const store = createStore();
  const leads = store.getSalesWorkspace("tenant_fit");
  const alicia = leads.find((lead) => lead.id === "lead_1");
  const priya = leads.find((lead) => lead.id === "lead_3");

  assert.equal(alicia?.salesStatus, "needs_reply");
  assert.match(alicia?.latestSummary ?? "", /schedule/i);
  assert.equal(alicia?.channel, "instagram");
  assert.equal(priya?.source, "landing_page");
  assert.equal(priya?.salesStatus, "new");
});

test("lead status updates sync with the sales workspace", () => {
  const store = createStore();
  const result = store.updateLeadStatus({
    tenantId: "tenant_fit",
    leadId: "lead_2",
    status: "qualified"
  });

  const updated = store.getSalesWorkspace("tenant_fit").find((lead) => lead.id === "lead_2");

  assert.equal(result.lead.salesStatus, "qualified");
  assert.equal(updated?.salesStatus, "qualified");
});

test("messages require coach approval before sending", () => {
  const store = createStore();

  assert.throws(
    () =>
      store.sendMessage({
        tenantId: "tenant_fit",
        personId: "lead_1",
        channel: "instagram",
        approved: false,
        body: "Here is the plan."
      }),
    /approved by the coach/
  );
});

test("workout logging and check-ins update client workflows", () => {
  const store = createStore();
  const log = store.createWorkoutLog({
    tenantId: "tenant_fit",
    assignmentId: "assignment_2",
    clientId: "client_2",
    status: "completed",
    completedExercises: 3,
    notes: "Finished despite a packed week."
  });

  const result = store.createCheckIn({
    tenantId: "tenant_fit",
    clientId: "client_2",
    energy: 4,
    confidence: 4,
    win: "Got both sessions in.",
    blocker: "Still working on scheduling."
  });

  assert.equal(log.status, "completed");
  assert.ok(["healthy", "neutral", "at_risk"].includes(result.health.health));
  assert.ok(result.health.score >= 45);
});

test("client portal renders workouts and resources", () => {
  const store = createStore();
  const html = renderClientPage(store.getClientPortalData("client_1", "tenant_fit"));

  assert.match(html, /Travel Workout Playbook/);
  assert.match(html, /3-Day Momentum Split/);
  assert.match(html, /Weekly reflection/);
});
