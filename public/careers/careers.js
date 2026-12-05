const form = document.querySelector("#career-form");
const fields = document.querySelector("#application-fields");
const feedback = document.querySelector("#career-feedback");
const submit = document.querySelector("#career-submit");
const position = form.elements.position;
const experience = form.elements.experience;
const years = form.elements.years;
const resume = form.elements.resume;
const resumeName = document.querySelector("#resume-name");
const removeResume = document.querySelector("#remove-resume");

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
    const response = await fetch(new URL("./jobs.json", import.meta.url));
    if (!response.ok) throw new Error("Job listings are unavailable");
    const { items } = await response.json();
    if (!Array.isArray(items)) throw new Error("Invalid job listings");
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
  if (field.disabled || field === resume || !field.id) return true;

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

async function checkResume(file) {
  const extension = file.name.split(".").at(-1).toLowerCase();
  if (!["pdf", "doc", "docx"].includes(extension))
    return "Choose a PDF, DOC or DOCX file.";
  if (file.size > 5 * 1024 * 1024) return "Choose a file no larger than 5 MB.";
  if (!file.size) return "The selected file is empty. Choose another file.";

  const bytes = new Uint8Array(await file.arrayBuffer());
  const decoder = new TextDecoder("windows-1252");
  const header = decoder.decode(bytes.subarray(0, 8));
  const doc = [208, 207, 17, 224, 161, 177, 26, 225];
  const archive =
    extension === "docx" && bytes[0] === 80 && bytes[1] === 75
      ? decoder.decode(bytes)
      : "";
  const valid =
    (extension === "pdf" && header.startsWith("%PDF-")) ||
    (extension === "doc" &&
      doc.every((byte, index) => bytes[index] === byte)) ||
    (archive.includes("word/document.xml") &&
      archive.includes("[Content_Types].xml"));
  return valid
    ? ""
    : "The file doesn’t match its extension. Choose a valid PDF, DOC or DOCX.";
}

let resumeCheck = Promise.resolve(true);

function updateResume() {
  const file = resume.files[0];
  removeResume.hidden = !file;
  resumeName.hidden = !file;
  resumeName.textContent = file ? "Checking " + file.name + "…" : "";
  showError(resume, "");

  if (!file) {
    resumeCheck = Promise.resolve(true);
    return;
  }
  resumeCheck = checkResume(file)
    .catch(() => "This file could not be read. Choose another file.")
    .then((message) => {
      if (resume.files[0] === file) {
        resumeName.textContent = "Selected file: " + file.name;
        showError(resume, message);
      }
      return !message;
    });
}

resume.addEventListener("change", updateResume);
removeResume.addEventListener("click", () => {
  resume.value = "";
  updateResume();
  resume.focus();
});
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
    let pendingCheck;
    do {
      pendingCheck = resumeCheck;
      await pendingCheck;
    } while (pendingCheck !== resumeCheck);
    for (const field of form.querySelectorAll("input, textarea, select"))
      validateField(field);
    const invalid = form.querySelector('[aria-invalid="true"]');
    if (invalid) {
      feedback.textContent = "Review the highlighted fields and try again.";
      feedback.hidden = false;
      invalid.focus();
    } else {
      feedback.textContent =
        "Your application passed the form checks. Online submissions are unavailable, so your details and résumé were not sent or saved.";
      feedback.hidden = false;
      feedback.focus();
    }
  } finally {
    submit.disabled = false;
    submit.removeAttribute("aria-busy");
  }
});

fields.disabled = false;
syncExperience();
updateResume();
void loadJobs();
