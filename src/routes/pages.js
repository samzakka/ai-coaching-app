import { escapeHtml, formatDateTime, titleCase } from "../lib/utils.js";

const salesStatuses = ["new", "needs_reply", "contacted", "follow_up_due", "qualified", "won", "lost"];

function shell({ title, body, tenant, pageClass = "" }) {
  const brand = tenant?.brandColor ?? "#ff6b3d";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="${escapeHtml(brand)}" />
    <title>${escapeHtml(title)}</title>
    <link rel="manifest" href="/manifest.json" />
    <link rel="stylesheet" href="/styles.css" />
  </head>
  <body class="${escapeHtml(pageClass)}" style="--brand:${escapeHtml(brand)};">
    ${body}
    <script type="module" src="/app.js"></script>
  </body>
</html>`;
}

function summaryCard(summary) {
  return `<article class="summary-card">
    <p class="eyebrow">${escapeHtml(summary.scope)}</p>
    <h3>${escapeHtml(summary.headline)}</h3>
    <div class="summary-grid">
      <div><span>${summary.stats.openQueue}</span><small>Open queue</small></div>
      <div><span>${summary.stats.hotLeads}</span><small>Hot leads</small></div>
      <div><span>${summary.stats.atRiskClients}</span><small>At-risk clients</small></div>
      <div><span>${summary.stats.workoutsCompleted}</span><small>Workout completion</small></div>
    </div>
    <ul class="mini-list">
      ${summary.recommendations.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
    </ul>
  </article>`;
}

function queueCard(item) {
  return `<article class="queue-card priority-${escapeHtml(item.priority)}">
    <div class="card-topline">
      <span class="pill">${escapeHtml(item.priority)}</span>
      <span class="muted">${escapeHtml(item.channel)}</span>
      <span class="muted">${escapeHtml(item.status)}</span>
    </div>
    <h3>${escapeHtml(item.personName)}</h3>
    <p>${escapeHtml(item.latestMessage?.body ?? "No messages yet.")}</p>
    <p class="muted">${escapeHtml(item.suggestedNextActions[0] ?? "")}</p>
    <form class="action-form" data-api-form="true" data-success="Reply queued.">
      <input type="hidden" name="tenantId" value="tenant_fit" />
      <input type="hidden" name="personId" value="${escapeHtml(item.personId)}" />
      <input type="hidden" name="channel" value="${escapeHtml(item.channel)}" />
      <input type="hidden" name="approved" value="true" />
      <textarea name="body" rows="3">Thanks for the update. Here is the next best step I recommend so we keep momentum high.</textarea>
      <button type="submit" formaction="/messages/send" formmethod="post">Approve & send</button>
    </form>
  </article>`;
}

function renderSalesLeadListItem(lead, isActive) {
  const lastActivityLabel = lead.lastActivityAt ? formatDateTime(lead.lastActivityAt) : "No activity yet";

  return `<button
    type="button"
    class="sales-lead-item${isActive ? " is-active" : ""}"
    role="tab"
    aria-selected="${String(isActive)}"
    aria-controls="sales-panel-${escapeHtml(lead.id)}"
    data-lead-target="${escapeHtml(lead.id)}"
  >
    <div class="sales-lead-row">
      <h3>${escapeHtml(lead.name)}</h3>
      <span class="pill status-pill status-${escapeHtml(lead.salesStatus)}">${escapeHtml(titleCase(lead.salesStatus))}</span>
    </div>
    <div class="sales-lead-meta">
      <span>${escapeHtml(titleCase(lead.source))}</span>
      <span>${escapeHtml(lastActivityLabel)}</span>
    </div>
    <p class="sales-lead-snippet">${escapeHtml(lead.latestSummary)}</p>
  </button>`;
}

function renderSalesMessage(message) {
  return `<article class="sales-thread-item ${escapeHtml(message.direction)}">
    <p>${escapeHtml(message.body)}</p>
    <small>${escapeHtml(formatDateTime(message.createdAt))}</small>
  </article>`;
}

function renderSalesNote(note) {
  return `<article class="sales-note-item">
    <p>${escapeHtml(note.summary)}</p>
    <small>${escapeHtml(formatDateTime(note.createdAt))}</small>
  </article>`;
}

function renderSalesDetailPanel(lead, isActive) {
  return `<article
    class="sales-detail-panel${isActive ? " is-active" : ""}"
    id="sales-panel-${escapeHtml(lead.id)}"
    role="tabpanel"
    data-lead-panel="${escapeHtml(lead.id)}"
    ${isActive ? "" : "hidden"}
  >
    <div class="card-topline">
      <span class="pill status-pill status-${escapeHtml(lead.salesStatus)}">${escapeHtml(titleCase(lead.salesStatus))}</span>
      <span class="pill temp-${escapeHtml(lead.score.temperature)}">${escapeHtml(lead.score.temperature)}</span>
      <span class="muted">${escapeHtml(titleCase(lead.source))} • ${escapeHtml(titleCase(lead.channel))}</span>
    </div>
    <div class="sales-detail-header">
      <div>
        <h3>${escapeHtml(lead.name)}</h3>
        <p>${escapeHtml(lead.brief.summary)}</p>
      </div>
      <p class="sales-detail-confidence muted">${Math.round(lead.score.confidence * 100)}% confidence</p>
    </div>

    <div class="sales-detail-grid">
      <div class="sales-info-card">
        <strong>Goal</strong>
        <p>${escapeHtml(lead.goal)}</p>
      </div>
      <div class="sales-info-card">
        <strong>Last message</strong>
        <p>${escapeHtml(lead.latestMessage?.body ?? "No messages yet. Start with a short reply that confirms the next step.")}</p>
      </div>
      <div class="sales-info-card">
        <strong>Likely objections</strong>
        <p>${escapeHtml(lead.brief.likelyObjections.join(", "))}</p>
      </div>
      <div class="sales-info-card">
        <strong>Recommended next step</strong>
        <p>${escapeHtml(lead.score.suggestedNextActions[0] ?? lead.brief.suggestedFollowUp)}</p>
      </div>
    </div>

    <div class="sales-actions">
      <article class="sales-action-card">
        <h4>Update lead status</h4>
        <form class="stack-form compact" data-api-form="true" data-success="Lead status updated.">
          <input type="hidden" name="tenantId" value="tenant_fit" />
          <input type="hidden" name="leadId" value="${escapeHtml(lead.id)}" />
          <label>Status
            <select name="status">
              ${salesStatuses
                .map(
                  (status) =>
                    `<option value="${escapeHtml(status)}"${lead.salesStatus === status ? " selected" : ""}>${escapeHtml(titleCase(status))}</option>`
                )
                .join("")}
            </select>
          </label>
          <button type="submit" formaction="/leads/${escapeHtml(lead.id)}/status" formmethod="post">Save status</button>
        </form>
      </article>

      <article class="sales-action-card">
        <h4>Add note</h4>
        <form class="stack-form compact" data-api-form="true" data-success="Lead note saved.">
          <input type="hidden" name="tenantId" value="tenant_fit" />
          <input type="hidden" name="leadId" value="${escapeHtml(lead.id)}" />
          <label>Coach note
            <textarea name="summary" rows="4">Discussed ${escapeHtml(lead.name.split(" ")[0])}'s goal and clarified the main blocker before the next follow-up.</textarea>
          </label>
          <button type="submit" formaction="/ingest/call-note" formmethod="post">Save note</button>
        </form>
      </article>

      <article class="sales-action-card">
        <h4>Send response</h4>
        <form class="stack-form compact" data-api-form="true" data-success="Response sent.">
          <input type="hidden" name="tenantId" value="tenant_fit" />
          <input type="hidden" name="personId" value="${escapeHtml(lead.id)}" />
          <input type="hidden" name="channel" value="${escapeHtml(lead.channel)}" />
          <input type="hidden" name="approved" value="true" />
          <label>Reply
            <textarea name="body" rows="4">${escapeHtml(lead.brief.suggestedFollowUp)}</textarea>
          </label>
          <button type="submit" formaction="/messages/send" formmethod="post">Send reply</button>
        </form>
      </article>
    </div>

    <div class="sales-history">
      <section class="sales-history-card">
        <div class="sales-history-heading">
          <h4>Recent messages</h4>
          <p class="muted">${lead.messages.length} saved</p>
        </div>
        <div class="sales-thread-list">
          ${lead.messages.length ? lead.messages.slice(0, 4).map(renderSalesMessage).join("") : `<p class="muted">No messages yet.</p>`}
        </div>
      </section>

      <section class="sales-history-card">
        <div class="sales-history-heading">
          <h4>Coach notes</h4>
          <p class="muted">${lead.notes.length} saved</p>
        </div>
        <div class="sales-note-list">
          ${lead.notes.length ? lead.notes.slice(0, 4).map(renderSalesNote).join("") : `<p class="muted">No notes yet.</p>`}
        </div>
      </section>
    </div>
  </article>`;
}

function renderSalesWorkspace(leads, selectedLeadId) {
  const activeLeadId = leads.some((lead) => lead.id === selectedLeadId) ? selectedLeadId : leads[0]?.id;

  if (!activeLeadId) {
    return `<div class="sales-empty-state">
      <h3>No leads yet</h3>
      <p class="muted">Use the intake form above to create your first lead.</p>
    </div>`;
  }

  return `<div class="sales-workspace" data-lead-workspace="true">
    <div class="sales-lead-list" role="tablist" aria-label="Sales lead list">
      ${leads.map((lead) => renderSalesLeadListItem(lead, lead.id === activeLeadId)).join("")}
    </div>
    <div class="sales-detail-list">
      ${leads.map((lead) => renderSalesDetailPanel(lead, lead.id === activeLeadId)).join("")}
    </div>
  </div>`;
}

function clientCard(client) {
  const suggestion = client.trainingSuggestion;
  return `<article class="client-card health-${escapeHtml(client.health.health)}">
    <div class="card-topline">
      <span class="pill">${escapeHtml(titleCase(client.health.health))}</span>
      <span class="muted">Health score ${client.health.score}</span>
    </div>
    <h3>${escapeHtml(client.name)}</h3>
    <p>${escapeHtml(client.health.reasons.join(" "))}</p>
    <div class="info-block">
      <strong>Save action</strong>
      <p>${escapeHtml(client.health.suggestedNextActions[0] ?? "")}</p>
    </div>
    <div class="info-block">
      <strong>Training copilot suggestion</strong>
      <p>${escapeHtml(suggestion.summary)}</p>
      <p class="muted">${escapeHtml(suggestion.coachNote)}</p>
    </div>
    <a class="secondary-link" href="/client/${escapeHtml(client.id)}">Open client portal</a>
  </article>`;
}

function contentIdeaCard(idea) {
  return `<article class="idea-card">
    <div class="card-topline">
      <span class="pill">${escapeHtml(idea.businessImpact)}</span>
      <span class="muted">${idea.frequency} repeated mentions</span>
    </div>
    <h3>${escapeHtml(idea.theme)}</h3>
    <p><strong>Hook:</strong> ${escapeHtml(idea.hook)}</p>
    <p><strong>Angle:</strong> ${escapeHtml(idea.angle)}</p>
    <p><strong>Filming:</strong> ${escapeHtml(idea.filmingSuggestion)}</p>
  </article>`;
}

function renewalCard(renewal) {
  return `<article class="renewal-card">
    <div class="card-topline">
      <span class="pill">${renewal.daysUntilRenewal} days</span>
      <span class="muted">${escapeHtml(renewal.stage)}</span>
    </div>
    <h3>${escapeHtml(renewal.client.name)}</h3>
    <p>${escapeHtml(renewal.health.suggestedNextActions[0] ?? "")}</p>
    <p class="muted">Renewal target: ${escapeHtml(formatDateTime(renewal.renewalDate))}</p>
  </article>`;
}

export function renderCoachPage(data, options = {}) {
  const { tenant, coach, clients, contentIdeas, renewals, summaries, workouts } = data;
  const salesWorkspace = data.salesWorkspace ?? data.leads ?? [];
  const selectedLeadId = options.selectedLeadId;

  return shell({
    title: `${tenant.name} Coach OS`,
    tenant,
    pageClass: "coach-page",
    body: `<main class="layout-shell">
      <section class="hero coach-hero">
        <div>
          <p class="eyebrow">Coach OS</p>
          <h1>${escapeHtml(tenant.name)}</h1>
          <p class="hero-copy">A focused operating system for leads, follow-up, retention, and structured training delivery.</p>
        </div>
        <div class="hero-panel">
          <p class="muted">Coach</p>
          <h2>${escapeHtml(coach.name)}</h2>
          <p>Priority queue, AI suggestions, and workout delivery in one workflow.</p>
          <div class="hero-links">
            <a href="/client/client_1">Client portal demo</a>
            <a href="/api">API snapshot</a>
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Daily rhythm</p>
            <h2>Daily, weekly, monthly summaries</h2>
          </div>
        </div>
        <div class="summary-tabs" data-summary-tabs="true">
          <div class="summary-tab-list" role="tablist" aria-label="Coach summary views">
            <button type="button" class="summary-tab is-active" role="tab" aria-selected="true" data-summary-target="daily">Daily</button>
            <button type="button" class="summary-tab" role="tab" aria-selected="false" data-summary-target="weekly">Weekly</button>
            <button type="button" class="summary-tab" role="tab" aria-selected="false" data-summary-target="monthly">Monthly</button>
          </div>
          <div class="summary-panels">
            <div class="summary-panel is-active" role="tabpanel" data-summary-panel="daily">
              ${summaryCard(summaries.daily)}
            </div>
            <div class="summary-panel" role="tabpanel" hidden data-summary-panel="weekly">
              ${summaryCard(summaries.weekly)}
            </div>
            <div class="summary-panel" role="tabpanel" hidden data-summary-panel="monthly">
              ${summaryCard(summaries.monthly)}
            </div>
          </div>
        </div>
      </section>

      <section class="panel two-column">
        <div>
          <div class="section-heading">
            <div>
              <p class="eyebrow">Lead intake</p>
              <h2>Add a lead</h2>
            </div>
          </div>
          <form class="stack-form" data-api-form="true" data-success="Lead ingested and scored.">
            <input type="hidden" name="tenantId" value="tenant_fit" />
            <label>Name<input name="name" value="Casey Moore" /></label>
            <label>Email<input name="email" value="casey@example.com" /></label>
            <label>Source
              <select name="source">
                <option value="instagram">Instagram</option>
                <option value="landing_page">Landing page</option>
                <option value="website">Website</option>
                <option value="email">Email</option>
              </select>
            </label>
            <label>Goal<textarea name="goal" rows="2">Lose fat, stay consistent, and stop falling off when work gets hectic.</textarea></label>
            <label>Initial message<textarea name="initialMessage" rows="3">I am ready to start soon but I need accountability and something realistic for my schedule.</textarea></label>
            <button type="submit" formaction="/ingest/lead-form" formmethod="post">Create lead</button>
          </form>
        </div>

        <div>
          <div class="section-heading">
            <div>
              <p class="eyebrow">Programming</p>
              <h2>Assign a workout</h2>
            </div>
          </div>
          <form class="stack-form" data-assign-form="true" data-success="Workout assigned.">
            <label>Workout
              <select name="workoutId">
                ${workouts.map((workout) => `<option value="${escapeHtml(workout.id)}">${escapeHtml(workout.name)}</option>`).join("")}
              </select>
            </label>
            <label>Client
              <select name="clientId">
                ${clients.map((client) => `<option value="${escapeHtml(client.id)}">${escapeHtml(client.name)}</option>`).join("")}
              </select>
            </label>
            <label>Scheduled for<input name="scheduledFor" value="Tomorrow morning" /></label>
            <button type="submit">Assign workout</button>
          </form>
        </div>
      </section>

      <section class="panel">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Sales</p>
            <h2>Sales workspace</h2>
          </div>
          <p class="muted">${salesWorkspace.length} leads</p>
        </div>
        ${renderSalesWorkspace(salesWorkspace, selectedLeadId)}
      </section>

      <section class="panel two-column">
        <div>
          <div class="section-heading">
            <div>
              <p class="eyebrow">Retention</p>
              <h2>Client health & training suggestions</h2>
            </div>
          </div>
          <div class="card-grid single-column">
            ${clients.map(clientCard).join("")}
          </div>
        </div>
        <div>
          <div class="section-heading">
            <div>
              <p class="eyebrow">Renewals</p>
              <h2>Coach-assisted save actions</h2>
            </div>
          </div>
          <div class="card-grid single-column">
            ${renewals.map(renewalCard).join("")}
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Content coach</p>
            <h2>Topic opportunities from real lead language</h2>
          </div>
        </div>
        <div class="card-grid">
          ${contentIdeas.map(contentIdeaCard).join("")}
        </div>
      </section>
    </main>`
  });
}

function renderWorkoutCard(assignment) {
  return `<article class="workout-card">
    <div class="card-topline">
      <span class="pill">${escapeHtml(assignment.status)}</span>
      <span class="muted">${escapeHtml(assignment.scheduledFor)}</span>
    </div>
    <h3>${escapeHtml(assignment.workout.name)}</h3>
    <p>${escapeHtml(assignment.workout.goal)}</p>
    <ul class="exercise-list">
      ${assignment.workout.exercises
        .map(
          (exercise) =>
            `<li><strong>${escapeHtml(exercise.name)}</strong><span>${exercise.sets} x ${escapeHtml(exercise.reps)}</span></li>`
        )
        .join("")}
    </ul>
    <form class="stack-form compact" data-api-form="true" data-success="Workout log saved.">
      <input type="hidden" name="tenantId" value="tenant_fit" />
      <input type="hidden" name="clientId" value="${escapeHtml(assignment.clientId)}" />
      <input type="hidden" name="assignmentId" value="${escapeHtml(assignment.id)}" />
      <input type="hidden" name="status" value="completed" />
      <input type="hidden" name="completedExercises" value="${assignment.workout.exercises.length}" />
      <label>Session note<textarea name="notes" rows="2">Felt strong and kept rest times tight.</textarea></label>
      <button type="submit" formaction="/workout-logs" formmethod="post">Mark complete</button>
    </form>
  </article>`;
}

export function renderClientPage(data) {
  const { tenant, coach, client, assignments, messages, checkIns, resources, health } = data;

  return shell({
    title: `${client.name} Portal`,
    tenant,
    pageClass: "client-page",
    body: `<main class="layout-shell client-layout">
      <section class="hero client-hero">
        <div>
          <p class="eyebrow">Client portal</p>
          <h1>${escapeHtml(client.name)}</h1>
          <p class="hero-copy">A clean mobile-first coaching experience for workouts, check-ins, and coach communication.</p>
        </div>
        <div class="hero-panel">
          <p class="muted">Coach</p>
          <h2>${escapeHtml(coach.name)}</h2>
          <p>Current health: ${escapeHtml(titleCase(health.health))} (${health.score})</p>
          <a href="/">Back to coach dashboard</a>
        </div>
      </section>

      <section class="panel client-stats">
        <div class="stat-block">
          <span>${assignments.length}</span>
          <small>Assigned workouts</small>
        </div>
        <div class="stat-block">
          <span>${checkIns.length}</span>
          <small>Check-ins logged</small>
        </div>
        <div class="stat-block">
          <span>${messages.length}</span>
          <small>Messages saved</small>
        </div>
      </section>

      <section class="panel">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Training</p>
            <h2>Next workouts</h2>
          </div>
        </div>
        <div class="card-grid single-column">
          ${assignments.map(renderWorkoutCard).join("")}
        </div>
      </section>

      <section class="panel two-column">
        <div>
          <div class="section-heading">
            <div>
              <p class="eyebrow">Check-in</p>
              <h2>Weekly reflection</h2>
            </div>
          </div>
          <form class="stack-form" data-api-form="true" data-success="Check-in submitted.">
            <input type="hidden" name="tenantId" value="tenant_fit" />
            <input type="hidden" name="clientId" value="${escapeHtml(client.id)}" />
            <label>Energy
              <select name="energy">
                <option value="5">5 - high</option>
                <option value="4" selected>4 - good</option>
                <option value="3">3 - okay</option>
                <option value="2">2 - low</option>
                <option value="1">1 - drained</option>
              </select>
            </label>
            <label>Confidence
              <select name="confidence">
                <option value="5">5 - very confident</option>
                <option value="4" selected>4 - good</option>
                <option value="3">3 - mixed</option>
                <option value="2">2 - shaky</option>
                <option value="1">1 - struggling</option>
              </select>
            </label>
            <label>Biggest win<textarea name="win" rows="2">Kept my workouts on the calendar even during a busy week.</textarea></label>
            <label>Current blocker<textarea name="blocker" rows="2">Evening work calls are still my biggest friction point.</textarea></label>
            <button type="submit" formaction="/check-ins" formmethod="post">Submit check-in</button>
          </form>
        </div>

        <div>
          <div class="section-heading">
            <div>
              <p class="eyebrow">Resources</p>
              <h2>Support library</h2>
            </div>
          </div>
          <div class="card-grid single-column">
            ${resources
              .map(
                (resource) => `<article class="resource-card">
                  <h3>${escapeHtml(resource.title)}</h3>
                  <p>${escapeHtml(resource.summary)}</p>
                </article>`
              )
              .join("")}
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="section-heading">
          <div>
            <p class="eyebrow">Coach chat</p>
            <h2>Recent messages</h2>
          </div>
        </div>
        <div class="message-list">
          ${messages
            .map(
              (message) => `<article class="message-bubble ${escapeHtml(message.direction)}">
                <p>${escapeHtml(message.body)}</p>
                <small>${escapeHtml(formatDateTime(message.createdAt))}</small>
              </article>`
            )
            .join("")}
        </div>
      </section>
    </main>`
  });
}

export function renderApiPage() {
  return shell({
    title: "Coach OS API",
    body: `<main class="layout-shell api-shell">
      <section class="panel">
        <p class="eyebrow">API</p>
        <h1>Coach OS service boundaries</h1>
        <ul class="api-list">
          <li>POST /ingest/lead-form</li>
          <li>POST /ingest/message</li>
          <li>POST /ingest/call-note</li>
          <li>POST /leads/:id/status</li>
          <li>GET /queue</li>
          <li>POST /messages/send</li>
          <li>POST /ai/lead-score</li>
          <li>POST /ai/sales-brief</li>
          <li>POST /ai/content-ideas</li>
          <li>POST /ai/client-health</li>
          <li>POST /ai/training-suggestion</li>
          <li>POST /workouts</li>
          <li>POST /workouts/:id/assign</li>
          <li>POST /workout-logs</li>
          <li>POST /check-ins</li>
          <li>GET /renewals</li>
          <li>GET /dashboard/summary</li>
        </ul>
        <a href="/">Back to dashboard</a>
      </section>
    </main>`
  });
}

export function renderNotFoundPage() {
  return shell({
    title: "Not found",
    body: `<main class="layout-shell">
      <section class="panel">
        <p class="eyebrow">404</p>
        <h1>Page not found</h1>
        <a href="/">Return home</a>
      </section>
    </main>`
  });
}
