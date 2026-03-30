function parseValue(value) {
  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  if (/^-?\d+(\.\d+)?$/.test(value)) {
    return Number(value);
  }

  return value;
}

function serializeForm(form) {
  const formData = new FormData(form);
  const payload = {};

  for (const [key, value] of formData.entries()) {
    payload[key] = parseValue(String(value));
  }

  return payload;
}

function setFeedback(form, message, type = "success") {
  let feedback = form.querySelector(".form-feedback");

  if (!feedback) {
    feedback = document.createElement("p");
    feedback.className = "form-feedback";
    form.appendChild(feedback);
  }

  feedback.textContent = message;
  feedback.dataset.type = type;
}

async function submitForm(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const submitter = event.submitter;
  const payload = serializeForm(form);
  let endpoint = new URL(submitter?.formAction || form.action || window.location.pathname, window.location.origin).pathname;

  if (form.dataset.assignForm === "true") {
    endpoint = `/workouts/${payload.workoutId}/assign`;
    delete payload.workoutId;
    payload.tenantId = payload.tenantId ?? "tenant_fit";
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Request failed");
    }

    setFeedback(form, form.dataset.success || "Saved.");
    window.setTimeout(() => window.location.reload(), 650);
  } catch (error) {
    setFeedback(form, error.message || "Something went wrong.", "error");
  }
}

function registerForms() {
  const forms = document.querySelectorAll("form[data-api-form='true'], form[data-assign-form='true']");
  forms.forEach((form) => form.addEventListener("submit", submitForm));
}

function registerSummaryTabs() {
  const containers = document.querySelectorAll("[data-summary-tabs='true']");

  containers.forEach((container) => {
    const tabs = [...container.querySelectorAll("[data-summary-target]")];
    const panels = [...container.querySelectorAll("[data-summary-panel]")];

    function activateTab(target) {
      tabs.forEach((tab) => {
        const isActive = tab.dataset.summaryTarget === target;
        tab.classList.toggle("is-active", isActive);
        tab.setAttribute("aria-selected", String(isActive));
      });

      panels.forEach((panel) => {
        const isActive = panel.dataset.summaryPanel === target;
        panel.classList.toggle("is-active", isActive);
        panel.hidden = !isActive;
      });
    }

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => activateTab(tab.dataset.summaryTarget));
    });
  });
}

function registerLeadWorkspace() {
  const containers = document.querySelectorAll("[data-lead-workspace='true']");

  containers.forEach((container) => {
    const tabs = [...container.querySelectorAll("[data-lead-target]")];
    const panels = [...container.querySelectorAll("[data-lead-panel]")];

    if (!tabs.length || !panels.length) {
      return;
    }

    function setSelectedLead(leadId) {
      const url = new URL(window.location.href);
      url.searchParams.set("lead", leadId);
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }

    function activateLead(leadId, updateUrl = true) {
      tabs.forEach((tab) => {
        const isActive = tab.dataset.leadTarget === leadId;
        tab.classList.toggle("is-active", isActive);
        tab.setAttribute("aria-selected", String(isActive));
      });

      panels.forEach((panel) => {
        const isActive = panel.dataset.leadPanel === leadId;
        panel.classList.toggle("is-active", isActive);
        panel.hidden = !isActive;
      });

      if (updateUrl) {
        setSelectedLead(leadId);
      }
    }

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => activateLead(tab.dataset.leadTarget));
    });

    const urlLead = new URL(window.location.href).searchParams.get("lead");
    const initialLead =
      tabs.find((tab) => tab.dataset.leadTarget === urlLead)?.dataset.leadTarget ??
      tabs.find((tab) => tab.classList.contains("is-active"))?.dataset.leadTarget ??
      tabs[0]?.dataset.leadTarget;

    if (initialLead) {
      activateLead(initialLead, false);
    }
  });
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  try {
    let refreshed = false;
    const registration = await navigator.serviceWorker.register("/sw.js", {
      updateViaCache: "none"
    });

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshed) {
        return;
      }

      refreshed = true;
      window.location.reload();
    });

    await registration.update();
  } catch {
    // Skip noisy failures in the prototype.
  }
}

window.addEventListener("DOMContentLoaded", () => {
  registerForms();
  registerSummaryTabs();
  registerLeadWorkspace();
  registerServiceWorker();
});
