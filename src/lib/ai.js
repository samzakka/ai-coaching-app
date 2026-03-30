import { clamp, dedupe, groupBy, percentage } from "./utils.js";

const objectionLibrary = [
  {
    id: "time",
    keywords: ["busy", "time", "schedule", "work late", "kids", "travel"],
    label: "Time commitment",
    rebuttal:
      "Anchor the plan around the smallest repeatable week. Show how 3 focused sessions can still move them forward."
  },
  {
    id: "money",
    keywords: ["price", "cost", "afford", "expensive", "budget"],
    label: "Price sensitivity",
    rebuttal:
      "Tie the offer to cost of staying stuck and emphasize accountability, personalization, and faster decision-making."
  },
  {
    id: "confidence",
    keywords: ["failed", "consistency", "motivation", "fall off", "quit"],
    label: "Confidence from past inconsistency",
    rebuttal:
      "Lead with proof that the system adapts to real life and that coaching provides structure when motivation dips."
  },
  {
    id: "support",
    keywords: ["alone", "support", "accountability", "need help"],
    label: "Need for accountability",
    rebuttal:
      "Position the coaching relationship as hands-on support, fast feedback, and a plan they do not need to build alone."
  }
];

const contentThemes = [
  {
    id: "fat_loss",
    label: "Sustainable fat loss",
    keywords: ["fat loss", "lose weight", "lean", "body fat"]
  },
  {
    id: "strength",
    label: "Strength without burnout",
    keywords: ["stronger", "strength", "lift", "muscle", "progress"]
  },
  {
    id: "time",
    label: "Busy schedule training",
    keywords: ["busy", "schedule", "time", "work", "kids"]
  },
  {
    id: "plateau",
    label: "Breaking plateaus",
    keywords: ["plateau", "stuck", "not seeing progress", "slow progress"]
  },
  {
    id: "motivation",
    label: "Staying consistent",
    keywords: ["motivation", "consistent", "fall off", "discipline"]
  }
];

function collectTextParts(input) {
  return dedupe(
    input
      .flatMap((value) => {
        if (!value) {
          return [];
        }

        if (typeof value === "string") {
          return [value];
        }

        if (Array.isArray(value)) {
          return value;
        }

        return Object.values(value).filter((entry) => typeof entry === "string");
      })
      .map((part) => part.trim())
      .filter(Boolean)
  );
}

function findMatches(text, library) {
  const lower = text.toLowerCase();
  return library.filter((item) => item.keywords.some((keyword) => lower.includes(keyword)));
}

export function scoreLead({ lead, form, messages = [] }) {
  const text = collectTextParts([
    lead.goal,
    lead.source,
    form?.answers,
    ...messages.map((message) => message.body)
  ]).join(" | ");

  let score = 40;
  const reasons = [];

  if (/asap|ready now|this week|start now|immediately/.test(text.toLowerCase())) {
    score += 25;
    reasons.push("Lead expressed immediate buying intent.");
  }

  if (/coach|accountability|support|guidance/.test(text.toLowerCase())) {
    score += 15;
    reasons.push("Lead is explicitly looking for support and structure.");
  }

  if (/budget|expensive|cost|price/.test(text.toLowerCase())) {
    score -= 8;
    reasons.push("Price sensitivity is likely to show up in the close.");
  }

  if (/busy|kids|travel|work/.test(text.toLowerCase())) {
    score += 5;
    reasons.push("Lifestyle constraints create a strong case for personalized coaching.");
  }

  if (messages.length >= 2) {
    score += 10;
    reasons.push("Lead is engaging in conversation instead of bouncing after the first touch.");
  }

  const confidence = clamp(0.45 + messages.length * 0.08 + (form ? 0.12 : 0), 0.45, 0.94);
  const temperature = score >= 70 ? "hot" : score >= 52 ? "warm" : "cold";
  const urgency = score >= 70 ? "urgent" : score >= 52 ? "high" : "normal";
  const nextAction =
    temperature === "hot"
      ? "Book or confirm a sales call within 24 hours."
      : temperature === "warm"
        ? "Send a tailored follow-up that addresses likely objections and moves them to a call."
        : "Keep them in nurture with educational content and a low-friction CTA.";

  return {
    temperature,
    confidence: Number(confidence.toFixed(2)),
    reasons: dedupe(reasons),
    urgency,
    suggestedNextActions: [nextAction]
  };
}

export function generateSalesBrief({ lead, form, messages = [], callNotes = [] }) {
  const text = collectTextParts([
    lead.goal,
    form?.answers,
    ...messages.map((message) => message.body),
    ...callNotes.map((note) => note.summary)
  ]).join(" | ");

  const detectedObjections = findMatches(text, objectionLibrary);
  const likelyObjections = dedupe(
    detectedObjections.map((item) => item.label).concat(detectedObjections.length ? [] : ["Confidence from past inconsistency"])
  ).slice(0, 5);

  const rebuttals = likelyObjections.map((label) => {
    const match = objectionLibrary.find((item) => item.label === label);
    return {
      objection: label,
      response:
        match?.rebuttal ??
        "Reframe the objection around support, simplicity, and the gap between their current effort and a coached plan."
    };
  });

  const goals = dedupe([lead.goal, form?.answers?.primaryGoal].filter(Boolean));
  const tone = /hesitant|unsure|not sure/.test(text.toLowerCase()) ? "reassuring" : "confident";

  return {
    goals,
    tone,
    summary:
      goals.length > 0
        ? `Lead wants ${goals.join(" and ")} and is most likely to convert if the call stays outcome-focused and practical.`
        : "Lead needs a practical, low-friction explanation of how the coaching relationship works.",
    likelyObjections,
    rebuttals,
    closeStrategy:
      "Diagnose the real bottleneck first, mirror their language, and then present the coaching offer as the shortest path to consistency and measurable progress.",
    suggestedFollowUp:
      "Recap the plan in one paragraph, restate the first milestone, and give them a single clear next step with urgency."
  };
}

export function rankQueueItem({ conversation, latestMessage, leadScore, clientHealth }) {
  let weight = 20;

  if (conversation.status === "needs_reply") {
    weight += 30;
  }

  if (leadScore?.temperature === "hot") {
    weight += 25;
  }

  if (clientHealth?.health === "likely_non_renew") {
    weight += 28;
  }

  if (latestMessage?.direction === "inbound") {
    weight += 16;
  }

  if (conversation.channel === "instagram") {
    weight += 6;
  }

  const priority = weight >= 80 ? "urgent" : weight >= 60 ? "high" : weight >= 40 ? "normal" : "low";

  return {
    priority,
    score: weight,
    suggestedNextActions: [
      priority === "urgent"
        ? "Reply now and move this conversation to a confirmed next step."
        : "Keep the thread warm and log the next follow-up date."
    ]
  };
}

export function generateContentIdeas({ leads = [], messages = [] }) {
  const corpus = collectTextParts([
    ...leads.map((lead) => lead.goal),
    ...messages.map((message) => message.body)
  ]);

  const themeCounts = contentThemes.map((theme) => {
    const matches = corpus.filter((entry) =>
      theme.keywords.some((keyword) => entry.toLowerCase().includes(keyword))
    );

    return {
      theme: theme.label,
      count: matches.length,
      hook:
        theme.id === "time"
          ? "You do not need more time. You need a week that still works when life gets messy."
          : theme.id === "plateau"
            ? "If your progress feels stuck, it is usually not because you need more effort."
            : `What most people get wrong about ${theme.label.toLowerCase()}.`,
      angle:
        theme.id === "motivation"
          ? "Teach people how to stay consistent when motivation disappears."
          : `Use real lead language to answer the question behind ${theme.label.toLowerCase()}.`,
      cta: "Invite viewers to DM the word COACH for a personalized plan.",
      filmingSuggestion:
        theme.id === "strength"
          ? "Shoot in the gym and overlay quick form or progression callouts."
          : "Talk direct-to-camera, then cut to a simple example or client story."
    };
  });

  return themeCounts
    .filter((item) => item.count > 0)
    .sort((left, right) => right.count - left.count)
    .slice(0, 5)
    .map((item) => ({
      theme: item.theme,
      frequency: item.count,
      businessImpact: item.count >= 3 ? "high" : "medium",
      hook: item.hook,
      angle: item.angle,
      cta: item.cta,
      filmingSuggestion: item.filmingSuggestion
    }));
}

export function computeWorkoutAdherence(assignments = [], logs = []) {
  const completedAssignmentIds = new Set(logs.filter((log) => log.status === "completed").map((log) => log.assignmentId));
  return {
    completed: completedAssignmentIds.size,
    total: assignments.length,
    percentage: percentage(completedAssignmentIds.size, assignments.length)
  };
}

export function computeClientHealth({ client, checkIns = [], messages = [], assignments = [], logs = [], renewal }) {
  let score = 72;
  const reasons = [];

  const latestCheckIn = [...checkIns].sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))[0];
  const adherence = computeWorkoutAdherence(assignments, logs);

  if (adherence.total > 0 && adherence.percentage < 50) {
    score -= 20;
    reasons.push("Workout adherence is trending below 50%.");
  } else if (adherence.percentage >= 75) {
    score += 10;
    reasons.push("Workout adherence is strong.");
  }

  if (latestCheckIn?.energy <= 2 || latestCheckIn?.confidence <= 2) {
    score -= 16;
    reasons.push("Latest check-in shows low energy or low confidence.");
  }

  if (latestCheckIn?.win) {
    score += 6;
    reasons.push("Client is still reporting visible wins.");
  }

  const inboundMessages = messages.filter((message) => message.direction === "inbound").length;
  if (inboundMessages === 0) {
    score -= 8;
    reasons.push("Client engagement has gone quiet.");
  }

  if (renewal?.daysUntilRenewal <= 14) {
    score -= 6;
    reasons.push("Renewal is approaching soon.");
  }

  const health = score >= 78 ? "healthy" : score >= 60 ? "neutral" : score >= 45 ? "at_risk" : "likely_non_renew";
  const intervention =
    health === "healthy"
      ? "Celebrate progress and preview the next milestone early."
      : health === "neutral"
        ? "Ask one focused question about what would make the next two weeks easier to execute."
        : health === "at_risk"
          ? "Reach out with a simple reset plan, remove friction, and confirm a small win they can achieve this week."
          : "Schedule a direct conversation, restate progress already made, and offer a recommitment path with low resistance.";

  return {
    health,
    score: clamp(Math.round(score), 0, 100),
    reasons: dedupe(reasons),
    suggestedNextActions: [intervention]
  };
}

export function generateTrainingSuggestion({ client, assignments = [], logs = [], checkIns = [] }) {
  const adherence = computeWorkoutAdherence(assignments, logs);
  const latestCheckIn = [...checkIns].sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))[0];

  const recommendation =
    adherence.percentage < 50
      ? "Reduce the training week to 3 anchor sessions and shorten accessory blocks until consistency returns."
      : latestCheckIn?.energy <= 2
        ? "Keep the main lifts steady and trim total volume by 10-15% for the next week."
        : "Progress one main lift and keep session structure stable to reinforce momentum.";

  return {
    clientId: client.id,
    approved: false,
    summary: recommendation,
    suggestedChanges: [
      adherence.percentage < 50 ? "Lower frequency" : "Adjust training volume",
      "Add a coach note that explains why the next week is built for momentum"
    ],
    coachNote:
      "Frame this adjustment as strategic, not a step backward. The goal is to protect consistency and confidence."
  };
}

export function buildCoachSummary({ scope, queue = [], leads = [], atRiskClients = [], renewals = [], ideas = [], workouts = [] }) {
  const label = scope === "daily" ? "today" : scope === "weekly" ? "this week" : "this month";
  const completedWorkouts = workouts.filter((workout) => workout.status === "completed").length;
  const totalWorkouts = workouts.length;

  const recommendations = dedupe([
    queue[0] ? `Reply to ${queue[0].personName} first.` : null,
    leads[0]?.score ? `Prioritize ${leads[0].name} because they are marked ${leads[0].score.temperature}.` : null,
    atRiskClients[0] ? `Check in with ${atRiskClients[0].name} before their momentum drops further.` : null,
    ideas[0] ? `Record a post about ${ideas[0].theme.toLowerCase()} while that question is showing up often.` : null
  ]);

  return {
    scope,
    headline: `Best course of action for ${label}`,
    stats: {
      openQueue: queue.length,
      hotLeads: leads.filter((lead) => lead.score?.temperature === "hot").length,
      atRiskClients: atRiskClients.length,
      renewalsDue: renewals.length,
      workoutsCompleted: `${completedWorkouts}/${totalWorkouts}`
    },
    recommendations
  };
}

export function buildTopicClusters(messages = []) {
  const byTheme = groupBy(
    messages.flatMap((message) => {
      const matches = findMatches(message.body, contentThemes);
      return matches.map((theme) => theme.label);
    }),
    (theme) => theme
  );

  return [...byTheme.entries()].map(([theme, items]) => ({
    theme,
    count: items.length
  }));
}
