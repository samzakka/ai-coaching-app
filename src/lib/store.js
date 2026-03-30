import {
  buildCoachSummary,
  computeClientHealth,
  generateContentIdeas,
  generateSalesBrief,
  generateTrainingSuggestion,
  rankQueueItem,
  scoreLead
} from "./ai.js";
import { createId, formatShortDate, sortByDateDescending } from "./utils.js";

const leadStatusPriority = {
  needs_reply: 0,
  new: 1,
  contacted: 2,
  follow_up_due: 3,
  qualified: 4,
  won: 5,
  lost: 6
};

const validLeadStatuses = new Set(Object.keys(leadStatusPriority));

function iso(daysOffset = 0) {
  const value = new Date();
  value.setDate(value.getDate() + daysOffset);
  return value.toISOString();
}

function getLeadStatusRank(status) {
  return leadStatusPriority[status] ?? Number.MAX_SAFE_INTEGER;
}

function mapLeadStatusToConversationStatus(status) {
  if (status === "needs_reply") {
    return "needs_reply";
  }

  if (status === "follow_up_due") {
    return "follow_up_due";
  }

  if (status === "new") {
    return "new";
  }

  if (status === "lost") {
    return "closed_lost";
  }

  return "waiting";
}

function defaultChannelForSource(source) {
  return source === "instagram" ? "instagram" : "email";
}

function createSeedData() {
  return {
    tenants: [
      {
        id: "tenant_fit",
        name: "Northstar Performance",
        niche: "fitness",
        brandColor: "#ff6b3d",
        coachId: "coach_1"
      },
      {
        id: "tenant_demo",
        name: "Clarity Coaching",
        niche: "business",
        brandColor: "#0e7c86",
        coachId: "coach_2"
      }
    ],
    coaches: [
      {
        id: "coach_1",
        tenantId: "tenant_fit",
        name: "Jordan Stone",
        email: "jordan@northstar.example"
      },
      {
        id: "coach_2",
        tenantId: "tenant_demo",
        name: "Avery Cole",
        email: "avery@clarity.example"
      }
    ],
    contacts: [
      {
        id: "lead_1",
        tenantId: "tenant_fit",
        lifecycleStage: "lead",
        salesStatus: "needs_reply",
        name: "Alicia Reed",
        email: "alicia@example.com",
        phone: "555-0101",
        source: "instagram",
        goal: "Lose body fat while keeping strength during a busy work season",
        tags: ["fat_loss", "busy_schedule"],
        ownerCoachId: "coach_1"
      },
      {
        id: "lead_2",
        tenantId: "tenant_fit",
        lifecycleStage: "lead",
        salesStatus: "contacted",
        name: "Marcus Hill",
        email: "marcus@example.com",
        phone: "555-0102",
        source: "website",
        goal: "Build muscle and stay consistent after falling off multiple times",
        tags: ["muscle_gain", "consistency"],
        ownerCoachId: "coach_1"
      },
      {
        id: "lead_3",
        tenantId: "tenant_fit",
        lifecycleStage: "lead",
        salesStatus: "new",
        name: "Priya Bennett",
        email: "priya@example.com",
        phone: "555-0103",
        source: "landing_page",
        goal: "Lose weight without bouncing between strict plans and inconsistent weeks",
        tags: ["fat_loss", "landing_page"],
        ownerCoachId: "coach_1"
      },
      {
        id: "client_1",
        tenantId: "tenant_fit",
        lifecycleStage: "client",
        name: "Nina Patel",
        email: "nina@example.com",
        phone: "555-0110",
        source: "referral",
        goal: "Train three days a week and keep momentum through work travel",
        tags: ["strength", "travel"],
        ownerCoachId: "coach_1"
      },
      {
        id: "client_2",
        tenantId: "tenant_fit",
        lifecycleStage: "client",
        name: "Omar Lewis",
        email: "omar@example.com",
        phone: "555-0111",
        source: "instagram",
        goal: "Get stronger and stop missing workouts",
        tags: ["strength", "consistency"],
        ownerCoachId: "coach_1"
      },
      {
        id: "lead_other_tenant",
        tenantId: "tenant_demo",
        lifecycleStage: "lead",
        salesStatus: "needs_reply",
        name: "Taylor West",
        email: "taylor@example.com",
        phone: "555-0901",
        source: "email",
        goal: "Land three new consulting clients",
        tags: ["consulting"],
        ownerCoachId: "coach_2"
      }
    ],
    leadForms: [
      {
        id: "form_1",
        tenantId: "tenant_fit",
        leadId: "lead_1",
        createdAt: iso(-2),
        answers: {
          primaryGoal: "lose body fat and feel athletic again",
          urgency: "I want to start ASAP before summer.",
          blockers: "I work late and usually skip the gym when my schedule gets busy.",
          support: "I need accountability and a clear plan."
        }
      },
      {
        id: "form_2",
        tenantId: "tenant_fit",
        leadId: "lead_2",
        createdAt: iso(-3),
        answers: {
          primaryGoal: "build muscle",
          urgency: "I want to get going soon but I need to make sure I can stay consistent.",
          blockers: "I have started programs before and fallen off.",
          support: "A coach would help me stay accountable."
        }
      },
      {
        id: "form_3",
        tenantId: "tenant_fit",
        leadId: "lead_3",
        createdAt: iso(-1),
        answers: {
          primaryGoal: "lose weight and build routines I can sustain",
          urgency: "I want a fresh start this month.",
          blockers: "I always go too hard, burn out, and then stop.",
          support: "I need a practical plan and regular check-ins."
        }
      }
    ],
    conversations: [
      {
        id: "conv_1",
        tenantId: "tenant_fit",
        personId: "lead_1",
        channel: "instagram",
        status: "needs_reply",
        category: "sales"
      },
      {
        id: "conv_2",
        tenantId: "tenant_fit",
        personId: "lead_2",
        channel: "email",
        status: "follow_up_due",
        category: "sales"
      },
      {
        id: "conv_5",
        tenantId: "tenant_fit",
        personId: "lead_3",
        channel: "email",
        status: "new",
        category: "sales"
      },
      {
        id: "conv_3",
        tenantId: "tenant_fit",
        personId: "client_1",
        channel: "in_app",
        status: "client_active",
        category: "client_support"
      },
      {
        id: "conv_4",
        tenantId: "tenant_fit",
        personId: "client_2",
        channel: "sms",
        status: "needs_reply",
        category: "client_support"
      },
      {
        id: "conv_other",
        tenantId: "tenant_demo",
        personId: "lead_other_tenant",
        channel: "email",
        status: "needs_reply",
        category: "sales"
      }
    ],
    messages: [
      {
        id: "msg_1",
        tenantId: "tenant_fit",
        conversationId: "conv_1",
        personId: "lead_1",
        direction: "inbound",
        body: "I want to start now, but I am worried my work schedule will get in the way again.",
        createdAt: iso(-1)
      },
      {
        id: "msg_2",
        tenantId: "tenant_fit",
        conversationId: "conv_1",
        personId: "lead_1",
        direction: "outbound",
        body: "Totally fair. We can build a plan around your busiest weeks. What would make coaching feel worth it for you?",
        createdAt: iso(-1)
      },
      {
        id: "msg_3",
        tenantId: "tenant_fit",
        conversationId: "conv_1",
        personId: "lead_1",
        direction: "inbound",
        body: "Honestly accountability and a plan I can actually stick to. Price matters too.",
        createdAt: iso(-1)
      },
      {
        id: "msg_4",
        tenantId: "tenant_fit",
        conversationId: "conv_2",
        personId: "lead_2",
        direction: "inbound",
        body: "I have failed a few times before, so I want to know how hands-on your support is.",
        createdAt: iso(-2)
      },
      {
        id: "msg_5",
        tenantId: "tenant_fit",
        conversationId: "conv_3",
        personId: "client_1",
        direction: "inbound",
        body: "Hit all three workouts even while traveling. Feeling strong again.",
        createdAt: iso(-1)
      },
      {
        id: "msg_6",
        tenantId: "tenant_fit",
        conversationId: "conv_4",
        personId: "client_2",
        direction: "inbound",
        body: "Missed another session this week and I am frustrated. Work has been hectic.",
        createdAt: iso(-1)
      },
      {
        id: "msg_7",
        tenantId: "tenant_demo",
        conversationId: "conv_other",
        personId: "lead_other_tenant",
        direction: "inbound",
        body: "Can you help me get more consulting clients this quarter?",
        createdAt: iso(-1)
      }
    ],
    callNotes: [
      {
        id: "note_1",
        tenantId: "tenant_fit",
        leadId: "lead_1",
        summary:
          "Alicia is motivated, worried about price, and wants proof the plan can flex around late work nights.",
        createdAt: iso(-1)
      }
    ],
    workouts: [
      {
        id: "workout_1",
        tenantId: "tenant_fit",
        name: "3-Day Momentum Split",
        goal: "Build strength with flexible weekly structure",
        exercises: [
          { name: "Goblet Squat", sets: 3, reps: "8-10" },
          { name: "DB Bench Press", sets: 3, reps: "8-10" },
          { name: "Lat Pulldown", sets: 3, reps: "10-12" }
        ],
        createdAt: iso(-20)
      },
      {
        id: "workout_2",
        tenantId: "tenant_fit",
        name: "Strength Reset Week",
        goal: "Protect consistency during high-stress weeks",
        exercises: [
          { name: "Trap Bar Deadlift", sets: 3, reps: "5" },
          { name: "Split Squat", sets: 3, reps: "8 / side" },
          { name: "Push-Up", sets: 3, reps: "AMRAP" }
        ],
        createdAt: iso(-15)
      }
    ],
    assignments: [
      {
        id: "assignment_1",
        tenantId: "tenant_fit",
        workoutId: "workout_1",
        clientId: "client_1",
        status: "completed",
        scheduledFor: formatShortDate(iso(1)),
        createdAt: iso(-3)
      },
      {
        id: "assignment_2",
        tenantId: "tenant_fit",
        workoutId: "workout_2",
        clientId: "client_2",
        status: "assigned",
        scheduledFor: formatShortDate(iso(1)),
        createdAt: iso(-2)
      }
    ],
    workoutLogs: [
      {
        id: "log_1",
        tenantId: "tenant_fit",
        assignmentId: "assignment_1",
        clientId: "client_1",
        status: "completed",
        notes: "Felt great. Energy was high.",
        completedExercises: 3,
        createdAt: iso(-1)
      }
    ],
    checkIns: [
      {
        id: "checkin_1",
        tenantId: "tenant_fit",
        clientId: "client_1",
        energy: 4,
        confidence: 5,
        win: "Stayed on plan during travel",
        blocker: "",
        createdAt: iso(-1)
      },
      {
        id: "checkin_2",
        tenantId: "tenant_fit",
        clientId: "client_2",
        energy: 2,
        confidence: 2,
        win: "",
        blocker: "Work stress killed my routine this week.",
        createdAt: iso(-1)
      }
    ],
    resources: [
      {
        id: "resource_1",
        tenantId: "tenant_fit",
        title: "Travel Workout Playbook",
        summary: "How to stay on track during busy weeks and hotel-gym sessions."
      },
      {
        id: "resource_2",
        tenantId: "tenant_fit",
        title: "Warm-Up in 6 Minutes",
        summary: "A fast mobility flow before strength sessions."
      }
    ],
    renewals: [
      {
        id: "renewal_1",
        tenantId: "tenant_fit",
        clientId: "client_1",
        renewalDate: iso(12),
        daysUntilRenewal: 12,
        stage: "review_soon"
      },
      {
        id: "renewal_2",
        tenantId: "tenant_fit",
        clientId: "client_2",
        renewalDate: iso(8),
        daysUntilRenewal: 8,
        stage: "needs_save_plan"
      }
    ]
  };
}

export function createStore(seed = createSeedData()) {
  const state = structuredClone(seed);

  function getTenant(tenantId) {
    return state.tenants.find((tenant) => tenant.id === tenantId);
  }

  function getCoach(tenantId) {
    return state.coaches.find((coach) => coach.tenantId === tenantId);
  }

  function listContacts(tenantId) {
    return state.contacts.filter((contact) => contact.tenantId === tenantId);
  }

  function getContact(contactId) {
    return state.contacts.find((contact) => contact.id === contactId);
  }

  function listLeadForms(tenantId) {
    return state.leadForms.filter((form) => form.tenantId === tenantId);
  }

  function listMessages(tenantId) {
    return state.messages.filter((message) => message.tenantId === tenantId);
  }

  function listConversations(tenantId) {
    return state.conversations.filter((conversation) => conversation.tenantId === tenantId);
  }

  function getLeadConversation(leadId) {
    return state.conversations.find((conversation) => conversation.personId === leadId);
  }

  function getLeadMessages(leadId) {
    const conversationIds = state.conversations
      .filter((conversation) => conversation.personId === leadId)
      .map((conversation) => conversation.id);

    return sortByDateDescending(
      state.messages.filter((message) => conversationIds.includes(message.conversationId)),
      (message) => message.createdAt
    );
  }

  function getLeadNotes(leadId) {
    return sortByDateDescending(
      state.callNotes.filter((note) => note.leadId === leadId),
      (note) => note.createdAt
    );
  }

  function getLeadScore(contact) {
    const form = state.leadForms.find((entry) => entry.leadId === contact.id);
    const messages = getLeadMessages(contact.id);
    return scoreLead({ lead: contact, form, messages });
  }

  function getSalesBrief(contact) {
    const form = state.leadForms.find((entry) => entry.leadId === contact.id);
    const messages = getLeadMessages(contact.id);
    const callNotes = getLeadNotes(contact.id);
    return generateSalesBrief({ lead: contact, form, messages, callNotes });
  }

  function getClientHealth(clientId) {
    const client = getContact(clientId);
    const conversationIds = state.conversations
      .filter((conversation) => conversation.personId === clientId)
      .map((conversation) => conversation.id);
    const messages = state.messages.filter((message) => conversationIds.includes(message.conversationId));
    const assignments = state.assignments.filter((assignment) => assignment.clientId === clientId);
    const logs = state.workoutLogs.filter((log) => log.clientId === clientId);
    const checkIns = state.checkIns.filter((checkIn) => checkIn.clientId === clientId);
    const renewal = state.renewals.find((item) => item.clientId === clientId);

    return computeClientHealth({
      client,
      messages,
      assignments,
      logs,
      checkIns,
      renewal
    });
  }

  function getTrainingSuggestion(clientId) {
    const client = getContact(clientId);
    const assignments = state.assignments.filter((assignment) => assignment.clientId === clientId);
    const logs = state.workoutLogs.filter((log) => log.clientId === clientId);
    const checkIns = state.checkIns.filter((checkIn) => checkIn.clientId === clientId);
    return generateTrainingSuggestion({ client, assignments, logs, checkIns });
  }

  function ensureContact(contactId, tenantId) {
    const contact = getContact(contactId);

    if (!contact || contact.tenantId !== tenantId) {
      throw new Error("Contact not found for this tenant.");
    }

    return contact;
  }

  function ensureWorkout(workoutId, tenantId) {
    const workout = state.workouts.find((item) => item.id === workoutId && item.tenantId === tenantId);
    if (!workout) {
      throw new Error("Workout not found for this tenant.");
    }

    return workout;
  }

  return {
    state,
    getTenant,
    getCoach,
    listContacts,
    getContact,
    ingestLeadForm(payload) {
      const tenantId = payload.tenantId ?? "tenant_fit";
      const leadId = createId("lead");
      const formId = createId("form");
      const conversationId = createId("conv");

      const contact = {
        id: leadId,
        tenantId,
        lifecycleStage: "lead",
        salesStatus: payload.initialMessage ? "needs_reply" : "new",
        name: payload.name,
        email: payload.email,
        phone: payload.phone ?? "",
        source: payload.source ?? "manual",
        goal: payload.goal ?? payload.answers?.primaryGoal ?? "General fitness goals",
        tags: payload.tags ?? [],
        ownerCoachId: getCoach(tenantId)?.id
      };

      const form = {
        id: formId,
        tenantId,
        leadId,
        createdAt: new Date().toISOString(),
        answers: payload.answers ?? {}
      };

      state.contacts.push(contact);
      state.leadForms.push(form);

      const conversation = {
        id: conversationId,
        tenantId,
        personId: leadId,
        channel: defaultChannelForSource(payload.source),
        status: payload.initialMessage ? "needs_reply" : "new",
        category: "sales"
      };

      state.conversations.push(conversation);

      if (payload.initialMessage) {
        state.messages.push({
          id: createId("msg"),
          tenantId,
          conversationId,
          personId: leadId,
          direction: "inbound",
          body: payload.initialMessage,
          createdAt: new Date().toISOString()
        });
      }

      return {
        lead: contact,
        form,
        score: getLeadScore(contact)
      };
    },
    ingestMessage(payload) {
      const tenantId = payload.tenantId ?? "tenant_fit";
      const contact = ensureContact(payload.personId, tenantId);
      let conversation = state.conversations.find(
        (item) => item.tenantId === tenantId && item.personId === payload.personId && item.channel === payload.channel
      );

      if (!conversation) {
        conversation = {
          id: createId("conv"),
          tenantId,
          personId: payload.personId,
          channel: payload.channel ?? "in_app",
          status: "needs_reply",
          category: contact.lifecycleStage === "lead" ? "sales" : "client_support"
        };
        state.conversations.push(conversation);
      }

      const message = {
        id: createId("msg"),
        tenantId,
        conversationId: conversation.id,
        personId: payload.personId,
        direction: payload.direction ?? "inbound",
        body: payload.body,
        createdAt: new Date().toISOString()
      };

      state.messages.push(message);
      conversation.status = message.direction === "inbound" ? "needs_reply" : "waiting";

      if (contact.lifecycleStage === "lead" && message.direction === "inbound") {
        contact.salesStatus = "needs_reply";
      }

      return { message, conversation };
    },
    ingestCallNote(payload) {
      const tenantId = payload.tenantId ?? "tenant_fit";
      ensureContact(payload.leadId, tenantId);

      const note = {
        id: createId("note"),
        tenantId,
        leadId: payload.leadId,
        summary: payload.summary,
        createdAt: new Date().toISOString()
      };

      state.callNotes.push(note);

      return {
        note,
        salesBrief: getSalesBrief(getContact(payload.leadId))
      };
    },
    updateLeadStatus(payload) {
      const tenantId = payload.tenantId ?? "tenant_fit";
      const lead = ensureContact(payload.leadId, tenantId);

      if (lead.lifecycleStage !== "lead") {
        throw new Error("Only leads can be updated in the sales workspace.");
      }

      if (!validLeadStatuses.has(payload.status)) {
        throw new Error("Lead status is not supported.");
      }

      lead.salesStatus = payload.status;

      const conversation = getLeadConversation(payload.leadId);
      if (conversation) {
        conversation.status = mapLeadStatusToConversationStatus(payload.status);
      }

      return { lead, conversation };
    },
    sendMessage(payload) {
      const tenantId = payload.tenantId ?? "tenant_fit";
      const contact = ensureContact(payload.personId, tenantId);

      if (!payload.approved) {
        throw new Error("Messages must be approved by the coach before sending.");
      }

      const result = this.ingestMessage({
        tenantId,
        personId: payload.personId,
        channel: payload.channel,
        direction: "outbound",
        body: payload.body
      });

      result.conversation.status = "waiting";

      if (contact.lifecycleStage === "lead") {
        contact.salesStatus = payload.status ?? "contacted";
      }

      return result;
    },
    createWorkout(payload) {
      const tenantId = payload.tenantId ?? "tenant_fit";
      const workout = {
        id: createId("workout"),
        tenantId,
        name: payload.name,
        goal: payload.goal ?? "",
        exercises: payload.exercises ?? [],
        createdAt: new Date().toISOString()
      };

      state.workouts.push(workout);
      return workout;
    },
    assignWorkout(workoutId, payload) {
      const tenantId = payload.tenantId ?? "tenant_fit";
      ensureWorkout(workoutId, tenantId);
      ensureContact(payload.clientId, tenantId);

      const assignment = {
        id: createId("assignment"),
        tenantId,
        workoutId,
        clientId: payload.clientId,
        status: "assigned",
        scheduledFor: payload.scheduledFor ?? formatShortDate(new Date().toISOString()),
        createdAt: new Date().toISOString()
      };

      state.assignments.push(assignment);
      return assignment;
    },
    createWorkoutLog(payload) {
      const tenantId = payload.tenantId ?? "tenant_fit";
      ensureContact(payload.clientId, tenantId);

      const assignment = state.assignments.find(
        (item) => item.id === payload.assignmentId && item.clientId === payload.clientId && item.tenantId === tenantId
      );

      if (!assignment) {
        throw new Error("Workout assignment not found.");
      }

      assignment.status = payload.status ?? "completed";

      const log = {
        id: createId("log"),
        tenantId,
        assignmentId: payload.assignmentId,
        clientId: payload.clientId,
        status: payload.status ?? "completed",
        notes: payload.notes ?? "",
        completedExercises: payload.completedExercises ?? 0,
        createdAt: new Date().toISOString()
      };

      state.workoutLogs.push(log);
      return log;
    },
    createCheckIn(payload) {
      const tenantId = payload.tenantId ?? "tenant_fit";
      ensureContact(payload.clientId, tenantId);

      const checkIn = {
        id: createId("checkin"),
        tenantId,
        clientId: payload.clientId,
        energy: Number(payload.energy ?? 3),
        confidence: Number(payload.confidence ?? 3),
        win: payload.win ?? "",
        blocker: payload.blocker ?? "",
        createdAt: new Date().toISOString()
      };

      state.checkIns.push(checkIn);

      return {
        checkIn,
        health: getClientHealth(payload.clientId)
      };
    },
    getQueue(tenantId = "tenant_fit") {
      return listConversations(tenantId)
        .map((conversation) => {
          const person = getContact(conversation.personId);
          const messages = sortByDateDescending(
            state.messages.filter((message) => message.conversationId === conversation.id),
            (message) => message.createdAt
          );
          const latestMessage = messages[0];
          const leadScore = person.lifecycleStage === "lead" ? getLeadScore(person) : null;
          const clientHealth = person.lifecycleStage === "client" ? getClientHealth(person.id) : null;
          const ranking = rankQueueItem({ conversation, latestMessage, leadScore, clientHealth });

          return {
            id: conversation.id,
            personId: person.id,
            personName: person.name,
            lifecycleStage: person.lifecycleStage,
            channel: conversation.channel,
            status: conversation.status,
            latestMessage,
            priority: ranking.priority,
            suggestedNextActions: ranking.suggestedNextActions
          };
        })
        .sort((left, right) => {
          const order = { urgent: 0, high: 1, normal: 2, low: 3 };
          return order[left.priority] - order[right.priority];
        });
    },
    getLeadIntelligence(tenantId = "tenant_fit") {
      return listContacts(tenantId)
        .filter((contact) => contact.lifecycleStage === "lead")
        .map((lead) => ({
          ...lead,
          score: getLeadScore(lead),
          brief: getSalesBrief(lead)
        }))
        .sort((left, right) => {
          const order = { hot: 0, warm: 1, cold: 2 };
          return order[left.score.temperature] - order[right.score.temperature];
        });
    },
    getSalesWorkspace(tenantId = "tenant_fit") {
      return listContacts(tenantId)
        .filter((contact) => contact.lifecycleStage === "lead")
        .map((lead) => {
          const score = getLeadScore(lead);
          const brief = getSalesBrief(lead);
          const messages = getLeadMessages(lead.id);
          const notes = getLeadNotes(lead.id);
          const conversation = getLeadConversation(lead.id);
          const latestMessage = messages[0] ?? null;
          const latestNote = notes[0] ?? null;
          const lastActivityAt = latestMessage?.createdAt ?? latestNote?.createdAt ?? null;
          const latestSummary = latestMessage?.body ?? latestNote?.summary ?? brief.summary;

          return {
            ...lead,
            salesStatus: lead.salesStatus ?? "new",
            channel: conversation?.channel ?? defaultChannelForSource(lead.source),
            conversation,
            latestMessage,
            latestNote,
            lastActivityAt,
            latestSummary,
            score,
            brief,
            messages,
            notes
          };
        })
        .sort((left, right) => {
          const statusDelta = getLeadStatusRank(left.salesStatus) - getLeadStatusRank(right.salesStatus);
          if (statusDelta !== 0) {
            return statusDelta;
          }

          const temperatureOrder = { hot: 0, warm: 1, cold: 2 };
          const temperatureDelta = temperatureOrder[left.score.temperature] - temperatureOrder[right.score.temperature];
          if (temperatureDelta !== 0) {
            return temperatureDelta;
          }

          const leftTime = left.lastActivityAt ? new Date(left.lastActivityAt).getTime() : 0;
          const rightTime = right.lastActivityAt ? new Date(right.lastActivityAt).getTime() : 0;
          return rightTime - leftTime;
        });
    },
    getContentIdeas(tenantId = "tenant_fit") {
      const contacts = listContacts(tenantId).filter((contact) => contact.lifecycleStage === "lead");
      const messages = listMessages(tenantId);
      return generateContentIdeas({ leads: contacts, messages });
    },
    getRenewals(tenantId = "tenant_fit") {
      return state.renewals
        .filter((renewal) => renewal.tenantId === tenantId)
        .map((renewal) => ({
          ...renewal,
          client: getContact(renewal.clientId),
          health: getClientHealth(renewal.clientId)
        }))
        .sort((left, right) => left.daysUntilRenewal - right.daysUntilRenewal);
    },
    getClientInsights(tenantId = "tenant_fit") {
      return listContacts(tenantId)
        .filter((contact) => contact.lifecycleStage === "client")
        .map((client) => ({
          ...client,
          health: getClientHealth(client.id),
          trainingSuggestion: getTrainingSuggestion(client.id),
          assignments: state.assignments.filter((assignment) => assignment.clientId === client.id)
        }))
        .sort((left, right) => left.health.score - right.health.score);
    },
    getDashboardSummary(tenantId = "tenant_fit") {
      const queue = this.getQueue(tenantId);
      const leads = this.getLeadIntelligence(tenantId);
      const clients = this.getClientInsights(tenantId);
      const atRiskClients = clients.filter((client) =>
        ["at_risk", "likely_non_renew"].includes(client.health.health)
      );
      const renewals = this.getRenewals(tenantId);
      const ideas = this.getContentIdeas(tenantId);
      const workouts = state.assignments.filter((assignment) => assignment.tenantId === tenantId);

      return {
        daily: buildCoachSummary({ scope: "daily", queue, leads, atRiskClients, renewals, ideas, workouts }),
        weekly: buildCoachSummary({ scope: "weekly", queue, leads, atRiskClients, renewals, ideas, workouts }),
        monthly: buildCoachSummary({ scope: "monthly", queue, leads, atRiskClients, renewals, ideas, workouts })
      };
    },
    getCoachDashboardData(tenantId = "tenant_fit") {
      return {
        tenant: getTenant(tenantId),
        coach: getCoach(tenantId),
        queue: this.getQueue(tenantId),
        leads: this.getLeadIntelligence(tenantId),
        salesWorkspace: this.getSalesWorkspace(tenantId),
        contentIdeas: this.getContentIdeas(tenantId),
        renewals: this.getRenewals(tenantId),
        clients: this.getClientInsights(tenantId),
        summaries: this.getDashboardSummary(tenantId),
        resources: state.resources.filter((resource) => resource.tenantId === tenantId),
        workouts: state.workouts.filter((workout) => workout.tenantId === tenantId),
        assignments: state.assignments.filter((assignment) => assignment.tenantId === tenantId)
      };
    },
    getClientPortalData(clientId, tenantId = "tenant_fit") {
      const client = ensureContact(clientId, tenantId);
      const assignments = state.assignments
        .filter((assignment) => assignment.clientId === clientId)
        .map((assignment) => ({
          ...assignment,
          workout: state.workouts.find((workout) => workout.id === assignment.workoutId),
          latestLog: sortByDateDescending(
            state.workoutLogs.filter((log) => log.assignmentId === assignment.id),
            (log) => log.createdAt
          )[0]
        }));
      const messages = sortByDateDescending(
        state.messages.filter((message) => message.personId === clientId),
        (message) => message.createdAt
      );
      const checkIns = sortByDateDescending(
        state.checkIns.filter((checkIn) => checkIn.clientId === clientId),
        (checkIn) => checkIn.createdAt
      );
      const resources = state.resources.filter((resource) => resource.tenantId === tenantId);
      const health = getClientHealth(clientId);

      return {
        tenant: getTenant(tenantId),
        coach: getCoach(tenantId),
        client,
        assignments,
        messages,
        checkIns,
        resources,
        health
      };
    }
  };
}
