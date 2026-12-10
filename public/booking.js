// Homepage "Book a cleaning" form: saves the request to the database (shown in
// the admin under Booking Requests) and emails it to the business via Web3Forms.
import { supabaseRequest } from "/supabase.js";

const NOTIFY_URL = "https://api.web3forms.com/submit";
// Web3Forms access key for ladybosscleaners@outlook.com. It is meant to be
// public: it can only send email to that one inbox. Empty = email turned off.
const WEB3FORMS_KEY = "85e73abe-dc98-4fd8-a7c6-d3db1ec6b427";

const form = document.querySelector("#booking form");

function intOrNull(value) {
  const n = Number.parseInt(String(value ?? "").trim(), 10);
  return Number.isFinite(n) ? n : null;
}

async function sendEmail(request, { wait = false } = {}) {
  if (!WEB3FORMS_KEY) throw new Error("Email not configured");
  const response = await fetch(NOTIFY_URL, {
    method: "POST",
    // keepalive lets the email finish even if the visitor leaves the page.
    keepalive: !wait,
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      access_key: WEB3FORMS_KEY,
      subject: `New booking request: ${request.service} (${request.customer_name})`,
      from_name: "Ladyboss Cleaners website",
      replyto: request.email,
      Service: request.service,
      Name: request.customer_name,
      Email: request.email,
      Phone: request.phone,
      Address: request.address,
      "Area (sq ft)": request.area_sqft ?? "-",
      Bedrooms: request.bedrooms ?? "-",
      Bathrooms: request.bathrooms ?? "-",
      Notes: request.notes || "-",
    }),
    ...(wait ? { signal: AbortSignal.timeout(60000) } : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) throw new Error(`Email failed (${response.status})`);
}

if (form) {
  const output = form.querySelector("output");
  const button = form.querySelector("button");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);

    // Spam trap: real visitors never see or fill this field.
    if (String(data.get("_honey") || "").trim()) return;

    const request = {
      service: String(data.get("service") || ""),
      customer_name: String(data.get("name") || "").trim(),
      email: String(data.get("email") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      address: String(data.get("address") || "").trim(),
      area_sqft: intOrNull(data.get("area")),
      bedrooms: intOrNull(data.get("beds")),
      bathrooms: intOrNull(data.get("baths")),
      notes: String(data.get("notes") || "").trim() || null,
      terms_consent: data.get("terms") === "on",
    };

    button.disabled = true;
    const label = button.textContent;
    button.textContent = "Sending...";
    output.className = "";
    output.textContent = "";

    // Save first. If that works, the email goes out in the background so a slow
    // email service never keeps the visitor waiting. If saving fails, wait for
    // the email instead, so the request still reaches the business.
    let received = await supabaseRequest("booking_requests", { data: request }).then(
      () => true,
      () => false,
    );
    if (received) {
      sendEmail(request).catch(() => undefined);
    } else {
      received = await sendEmail(request, { wait: true }).then(() => true, () => false);
    }

    button.disabled = false;
    button.textContent = label;

    if (received) {
      form.reset();
      output.className = "booking-success";
      output.textContent = `Thank you, ${request.customer_name.split(" ")[0]}! Your booking request has been sent. We'll contact you soon to confirm the time and price.`;
    } else {
      output.className = "booking-error";
      output.textContent =
        "Sorry, your request could not be sent. Please try again, or email us at ladybosscleaners300@gmail.com.";
    }
  });
}
