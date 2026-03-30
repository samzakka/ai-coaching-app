import {
  computeClientHealth,
  generateContentIdeas,
  generateSalesBrief,
  generateTrainingSuggestion,
  scoreLead
} from "../lib/ai.js";
import { readJsonBody, sendJson } from "../lib/utils.js";

function normalizePayload(payload) {
  if (typeof payload !== "object" || payload === null) {
    return {};
  }

  return payload;
}

export async function handleApiRequest({ request, response, pathname, store }) {
  try {
    if (request.method === "GET" && pathname === "/queue") {
      return sendJson(response, 200, {
        status: "ok",
        data: store.getQueue()
      });
    }

    if (request.method === "GET" && pathname === "/renewals") {
      return sendJson(response, 200, {
        status: "ok",
        data: store.getRenewals()
      });
    }

    if (request.method === "GET" && pathname === "/dashboard/summary") {
      return sendJson(response, 200, {
        status: "ok",
        data: store.getDashboardSummary()
      });
    }

    if (request.method !== "POST") {
      return false;
    }

    const payload = normalizePayload(await readJsonBody(request));

    if (pathname === "/ingest/lead-form") {
      return sendJson(response, 201, {
        status: "created",
        data: store.ingestLeadForm(payload)
      });
    }

    if (pathname === "/ingest/message") {
      return sendJson(response, 201, {
        status: "created",
        data: store.ingestMessage(payload)
      });
    }

    if (pathname === "/ingest/call-note") {
      return sendJson(response, 201, {
        status: "created",
        data: store.ingestCallNote(payload)
      });
    }

    if (pathname === "/messages/send") {
      return sendJson(response, 201, {
        status: "sent",
        data: store.sendMessage(payload)
      });
    }

    const leadStatusMatch = pathname.match(/^\/leads\/([^/]+)\/status$/);
    if (leadStatusMatch) {
      return sendJson(response, 200, {
        status: "ok",
        data: store.updateLeadStatus({
          ...payload,
          leadId: leadStatusMatch[1]
        })
      });
    }

    if (pathname === "/ai/lead-score") {
      const lead = payload.lead ?? store.getContact(payload.leadId);
      return sendJson(response, 200, {
        status: "ok",
        data: scoreLead({
          lead,
          form: payload.form,
          messages: payload.messages ?? []
        })
      });
    }

    if (pathname === "/ai/sales-brief") {
      const lead = payload.lead ?? store.getContact(payload.leadId);
      return sendJson(response, 200, {
        status: "ok",
        data: generateSalesBrief({
          lead,
          form: payload.form,
          messages: payload.messages ?? [],
          callNotes: payload.callNotes ?? []
        })
      });
    }

    if (pathname === "/ai/content-ideas") {
      return sendJson(response, 200, {
        status: "ok",
        data: generateContentIdeas({
          leads: payload.leads ?? store.listContacts("tenant_fit").filter((contact) => contact.lifecycleStage === "lead"),
          messages: payload.messages ?? store.state.messages.filter((message) => message.tenantId === "tenant_fit")
        })
      });
    }

    if (pathname === "/ai/client-health") {
      if (payload.clientId) {
        return sendJson(response, 200, {
          status: "ok",
          data: store.getClientInsights().find((client) => client.id === payload.clientId)?.health
        });
      }

      return sendJson(response, 200, {
        status: "ok",
        data: computeClientHealth(payload)
      });
    }

    if (pathname === "/ai/training-suggestion") {
      if (payload.clientId) {
        return sendJson(response, 200, {
          status: "ok",
          data: store.getClientInsights().find((client) => client.id === payload.clientId)?.trainingSuggestion
        });
      }

      return sendJson(response, 200, {
        status: "ok",
        data: generateTrainingSuggestion(payload)
      });
    }

    if (pathname === "/workouts") {
      return sendJson(response, 201, {
        status: "created",
        data: store.createWorkout(payload)
      });
    }

    const assignMatch = pathname.match(/^\/workouts\/([^/]+)\/assign$/);
    if (assignMatch) {
      return sendJson(response, 201, {
        status: "created",
        data: store.assignWorkout(assignMatch[1], payload)
      });
    }

    if (pathname === "/workout-logs") {
      return sendJson(response, 201, {
        status: "created",
        data: store.createWorkoutLog(payload)
      });
    }

    if (pathname === "/check-ins") {
      return sendJson(response, 201, {
        status: "created",
        data: store.createCheckIn(payload)
      });
    }

    return false;
  } catch (error) {
    sendJson(response, 400, {
      status: "error",
      message: error instanceof Error ? error.message : "Unknown error"
    });
    return true;
  }
}
