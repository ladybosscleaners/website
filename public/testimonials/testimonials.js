import { supabaseRequest } from "/supabase.js";

const STORAGE_PUBLIC_BASE =
  "https://eelyfumdhmbepgdrymwl.supabase.co/storage/v1/object/public/testimonial-photos/";
const PAGE_SIZE = 6;
const reviewControls = document.querySelector("#review-controls");
const reviewService = document.querySelector("#review-service");
const reviewStatus = document.querySelector("#review-status");
const reviewGrid = document.querySelector("#review-grid");
const moreReviews = document.querySelector("#more-reviews");
const reviewCard = document.querySelector("#review-card");
const lightbox = document.querySelector("#photo-lightbox");
const lightboxImg = lightbox ? lightbox.querySelector("img") : null;
const closePhoto = document.querySelector("#close-photo");

const form = document.querySelector("#review-form");
const feedback = document.querySelector("#review-feedback");
const submit = document.querySelector("#submit-review");
const ratingValue = document.querySelector("#rating-value");
const ratingInputs = [...document.querySelectorAll('input[name="rating"]')];

let allReviews = [];
let filteredReviews = [];
let visibleCount = PAGE_SIZE;

function resolvePhotoUrl(imageUrl, imagePath) {
  if (
    typeof imageUrl === "string" &&
    /^https:\/\/eelyfumdhmbepgdrymwl\.supabase\.co\/storage\/v1\/object\/public\//.test(imageUrl)
  ) {
    return imageUrl;
  }
  if (typeof imagePath === "string") {
    if (/^\/testimonials\/photos\/[a-z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(imagePath)) {
      return imagePath;
    }
    if (/^(?:admin|submissions)\/[0-9a-f]+\.jpg$/i.test(imagePath)) {
      return `${STORAGE_PUBLIC_BASE}${imagePath}`;
    }
  }
  return null;
}

function formatDate(isoString) {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function clearElement(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

function populateServiceFilter(reviews) {
  const services = [...new Set(reviews.map((item) => item.service).filter(Boolean))];
  clearElement(reviewService);
  const allOption = document.createElement("option");
  allOption.value = "";
  allOption.textContent = "All services";
  reviewService.appendChild(allOption);
  for (const service of services) {
    const option = document.createElement("option");
    option.value = service;
    option.textContent = service;
    reviewService.appendChild(option);
  }
  reviewControls.hidden = services.length < 2;
}

function openLightbox(src, alt) {
  if (!lightbox || !lightboxImg) return;
  lightboxImg.src = src;
  lightboxImg.alt = alt;
  if (typeof lightbox.showModal === "function") {
    lightbox.showModal();
  }
}

function renderReviews() {
  clearElement(reviewGrid);
  if (!filteredReviews.length) {
    reviewStatus.hidden = false;
    reviewStatus.textContent = allReviews.length
      ? "No approved reviews match the selected service yet."
      : "Verified customer reviews will appear here as they’re approved.";
    moreReviews.hidden = true;
    return;
  }

  reviewStatus.hidden = true;
  for (const review of filteredReviews.slice(0, visibleCount)) {
    const card = reviewCard.content.firstElementChild.cloneNode(true);
    card.querySelector(".review-name").textContent = review.name;

    const cityEl = card.querySelector(".review-city");
    if (cityEl && review.city) {
      cityEl.textContent = review.city;
      cityEl.hidden = false;
    }

    const photoBtn = card.querySelector(".review-photo");
    if (review.photoConsent === true && review.photo) {
      const img = photoBtn.querySelector("img");
      img.src = review.photo;
      img.alt = `Photo shared by ${review.name}`;
      photoBtn.setAttribute("aria-label", `View photo from ${review.name}`);
      photoBtn.hidden = false;
      photoBtn.addEventListener("click", () => openLightbox(review.photo, img.alt));
    }

    const ratingEl = card.querySelector(".review-rating");
    ratingEl.textContent = "★".repeat(review.rating) + "☆".repeat(5 - review.rating);
    ratingEl.setAttribute("aria-label", `${review.rating} out of 5 stars`);

    card.querySelector(".review-text").textContent = review.text;
    card.querySelector(".review-service").textContent = review.service;

    const timeEl = card.querySelector("time");
    if (review.date) {
      timeEl.dateTime = review.date;
      timeEl.textContent = formatDate(review.date);
    }

    reviewGrid.append(card);
  }

  moreReviews.hidden = visibleCount >= filteredReviews.length;
}

function applyFilter() {
  const chosen = reviewService.value;
  filteredReviews = chosen
    ? allReviews.filter((item) => item.service === chosen)
    : allReviews;
  visibleCount = PAGE_SIZE;
  renderReviews();
}

async function fetchApprovedRows() {
  try {
    return await supabaseRequest("testimonials", {
      query: {
        select:
          "display_name,customer_location,service_type,rating,review,photo_consent,image_path,image_url,review_date,created_at",
        order: "review_date.desc,created_at.desc",
        limit: "100",
      },
    });
  } catch {
    return await supabaseRequest("testimonials", {
      query: {
        select: "display_name,service_type,rating,review,photo_consent,image_path,created_at",
        order: "created_at.desc",
        limit: "100",
      },
    });
  }
}

async function loadReviews() {
  try {
    const rows = await fetchApprovedRows();
    allReviews = rows
      .map((row) => ({
        name: row.display_name,
        city: row.customer_location || "",
        service: row.service_type,
        rating: row.rating,
        text: row.review,
        photoConsent: row.photo_consent,
        photo: resolvePhotoUrl(row.image_url, row.image_path),
        date: row.review_date || row.created_at,
      }))
      .filter(
        (review) =>
          Number.isInteger(review.rating) &&
          review.rating >= 1 &&
          review.rating <= 5 &&
          typeof review.name === "string" &&
          review.name.trim() &&
          typeof review.service === "string" &&
          review.service.trim() &&
          typeof review.text === "string" &&
          review.text.trim(),
      );

    populateServiceFilter(allReviews);
    applyFilter();
  } catch {
    reviewStatus.hidden = false;
    reviewStatus.textContent = "Customer reviews are temporarily unavailable.";
  }
}

if (closePhoto && lightbox) {
  closePhoto.addEventListener("click", () => lightbox.close());
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) lightbox.close();
  });
}

if (reviewService) {
  reviewService.addEventListener("change", applyFilter);
}

if (moreReviews) {
  moreReviews.addEventListener("click", () => {
    visibleCount += PAGE_SIZE;
    renderReviews();
  });
}

function updateRatingText() {
  const selected = ratingInputs.find((input) => input.checked);
  if (!ratingValue) return;
  ratingValue.textContent = selected
    ? `${selected.value} out of 5 ${selected.value === "1" ? "star" : "stars"} selected.`
    : "Choose a rating from 1 to 5.";
}

for (const input of ratingInputs) {
  input.addEventListener("change", updateRatingText);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity() || submit.disabled) return;
  submit.disabled = true;
  feedback.textContent = "Sending your review…";
  const fields = new FormData(form);
  try {
    await supabaseRequest("testimonials", {
      data: {
        customer_name: String(fields.get("name") || "").trim(),
        customer_email: String(fields.get("email") || "").trim(),
        service_type: String(fields.get("service") || "").trim(),
        rating: Number(fields.get("rating")),
        review: String(fields.get("review") || "").trim(),
        review_consent: fields.has("consent"),
      },
    });
    form.reset();
    updateRatingText();
    feedback.textContent = "Thank you! Your review has been submitted and is pending moderator approval.";
  } catch {
    feedback.textContent = "Your review could not be confirmed. Please try again.";
  } finally {
    submit.disabled = false;
  }
});

loadReviews();
