import { supabaseRequest } from "/supabase.js";

const form = document.querySelector("#career-form");
const fields = document.querySelector("#application-fields");
const feedback = document.querySelector("#career-feedback");
const submit = document.querySelector("#career-submit");
const position = form.elements.position;
const experience = form.elements.experience;
const years = form.elements.years;

const jobList = document.querySelector("#job-list");
const jobStatus = document.querySelector("#job-status");
const jobTemplate = document.querySelector("#job-template");
const generalOpportunity = document.querySelector("#general-opportunity");

const positionStatuses = {
  example: "Example role · not open",
  open: "Open",
  closed: "Closed",
  filled: "Filled",
};

function renderJobs(items) {
  const seen = new Set([position.value]);
  let openCount = 0;
  for (const job of items) {
    if (
      !job ||
      !Object.hasOwn(positionStatuses, job.status) ||
      typeof job.id !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(job.id) ||
      seen.has(job.id) ||
      ![job.title, job.location, job.description].every(
        (value) => typeof value === "string" && value.trim(),
      )
    )
      continue;
    seen.add(job.id);

    const card = jobTemplate.content.firstElementChild.cloneNode(true);
    const open = job.status === "open";
    card.classList.toggle("is-open", open);
    card.querySelector("h3").textContent = job.title;
    card.querySelector(".job-location").textContent = job.location;
    card.querySelector(".job-status").textContent =
      positionStatuses[job.status];
    card.querySelector(".job-description").textContent = job.description;

    const meta = card.querySelector(".job-meta");
    const details = [job.employment, job.experience].filter(
      (value) => typeof value === "string" && value.trim(),
    );
    meta.hidden = !details.length;
    meta.textContent = details.join(" · ");

    const list = card.querySelector("ul");
    const requirements = Array.isArray(job.requirements)
      ? job.requirements.filter(
          (value) => typeof value === "string" && value.trim(),
        )
      : [];
    for (const text of requirements.length
      ? requirements
      : ["Ask the recruitment team for details about this role."]) {
      const item = document.createElement("li");
      item.textContent = text;
      list.append(item);
    }
    card
      .querySelector("summary")
      .setAttribute("aria-label", "View Details for " + job.title);
    const apply = card.querySelector("a");
    apply.textContent = open ? "Apply Now" : "General Application";
    apply.dataset.position = open ? job.id : "general";
    if (open) {
      position.add(new Option(job.title, job.id));
      ++openCount;
    }
    jobList.append(card);
  }

  if (openCount) {
    jobStatus.textContent =
      openCount === 1 ? "1 open position" : openCount + " open positions";
    document.querySelector("#opportunity-message").textContent =
      "You can also submit a general application if none of the open roles matches your interests.";
  } else {
    jobStatus.textContent = "No verified vacancies are currently listed.";
  }
}

async function loadJobs() {
  try {
    const items = await supabaseRequest("job_listings", { query: {
      select: "id,title,status,location,description,requirements,employment,experience",
      order: "sort_order.asc,id.asc",
    } });
    renderJobs(items);
  } catch {
    jobStatus.textContent =
      "Job listings are temporarily unavailable. You can still view the general application.";
  }
}

for (const parent of [jobList, generalOpportunity]) {
  parent.addEventListener("click", (event) => {
    const link = event.target.closest("[data-position]");
    if (link) position.value = link.dataset.position;
  });
}

function syncExperience() {
  const hasExperience = experience.value === "yes";
  years.closest(".years-wrap").hidden = !hasExperience;
  years.disabled = !hasExperience;
  years.required = hasExperience;
  if (!hasExperience) {
    years.value = "";
    showError(years, "");
  }
}

const requiredMessages = {
  "full-name": "Enter your full name.",
  email: "Enter your email address.",
  phone: "Enter your phone number.",
  city: "Enter your current city.",
  zip: "Enter your ZIP code.",
  years: "Enter your years of cleaning experience.",
  privacy: "Please confirm that you have read the Privacy Policy.",
};

function showError(field, message) {
  const error = document.getElementById(field.id + "-error");
  if (!error) return;
  error.textContent = message;
  error.hidden = !message;
  if (message) field.setAttribute("aria-invalid", "true");
  else field.removeAttribute("aria-invalid");
}

function validateField(field) {
  if (field.disabled || !field.id) return true;

  let message = "";
  const missing =
    field.type === "checkbox" ? !field.checked : !field.value.trim();
  if (field.required && (missing || field.validity.valueMissing)) {
    message = requiredMessages[field.id];
  } else if (field === form.elements.email && field.validity.typeMismatch) {
    message = "Enter a valid email address, such as name@example.com.";
  } else if (
    field === form.elements.phone &&
    field.value.replace(/\D/g, "").length < 7
  ) {
    message = "Enter a phone number with at least seven digits.";
  } else if (field === form.elements.zip && field.validity.patternMismatch) {
    message =
      "Enter a five-digit ZIP code or ZIP+4, such as 60601 or 60601-1234.";
  } else if (!field.validity.valid) {
    message =
      field === years
        ? "Enter a whole number from 0 to 80."
        : field.validationMessage;
  }

  showError(field, message);
  return !message;
}

experience.addEventListener("change", syncExperience);
form.addEventListener("focusout", (event) => {
  if (event.target.matches('input:not([type="file"]), textarea, select'))
    validateField(event.target);
});
form.addEventListener("input", (event) => {
  feedback.hidden = true;
  if (event.target.hasAttribute("aria-invalid")) validateField(event.target);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  feedback.hidden = true;

  submit.disabled = true;
  submit.setAttribute("aria-busy", "true");
  try {
    for (const field of form.querySelectorAll("input, textarea, select"))
      validateField(field);
    const invalid = form.querySelector('[aria-invalid="true"]');
    if (invalid) {
      feedback.textContent = "Review the highlighted fields and try again.";
      feedback.hidden = false;
      invalid.focus();
    } else {
      const data = new FormData(form);
      const details = Object.fromEntries(
        ["city", "zip", "employment", "location", "availability", "experience",
          "years", "introduction", "motivation", "comments"]
          .map((key) => [key, data.get(key)?.trim() || ""]),
      );
      await supabaseRequest("job_applications", { data: {
        applicant_name: data.get("full-name").trim(),
        email: data.get("email").trim(),
        phone: data.get("phone").trim(),
        position: data.get("position") === "general" ? null : data.get("position"),
        application_data: details,
        privacy_consent: data.has("privacy"),
      } });
      form.reset();
      syncExperience();
      feedback.textContent = "Thank you. Your application has been submitted.";
      feedback.hidden = false;
      feedback.focus();
    }
  } catch {
    feedback.textContent = "Your application could not be confirmed. Please try again.";
    feedback.hidden = false;
    feedback.focus();
  } finally {
    submit.disabled = false;
    submit.removeAttribute("aria-busy");
  }
});

fields.disabled = false;
syncExperience();
void loadJobs();
