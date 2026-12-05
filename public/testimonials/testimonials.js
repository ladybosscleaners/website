import { supabaseRequest } from "/supabase.js";

const reviewStatus = document.querySelector('#review-status');
const reviewList = document.querySelector('#review-list');
const reviewCard = document.querySelector('#review-card');

function renderReview(review) {
  const card = reviewCard.content.cloneNode(true);
  card.querySelector('.review-name').textContent = review.name;
  card.querySelector('.review-service').textContent = review.service;
  card.querySelector('.review-stars').textContent = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
  card.querySelector('.review-score').textContent = `${review.rating} out of 5 stars`;
  card.querySelector('.review-text').textContent = review.text;

  if (review.photoConsent === true && typeof review.photo === 'string'
      && /^\/testimonials\/photos\/[a-z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(review.photo)) {
    const photo = card.querySelector('.review-photo');
    photo.src = review.photo;
    photo.hidden = false;
  }

  reviewList.append(card);
}

async function loadReviews() {
  try {
    const rows = await supabaseRequest("testimonials", { query: {
      select: "display_name,service_type,rating,review,photo_consent,image_path",
      order: "created_at.desc",
      limit: "100",
    } });
    const reviews = rows.map((row) => ({
      name: row.display_name,
      service: row.service_type,
      rating: row.rating,
      text: row.review,
      photoConsent: row.photo_consent,
      photo: row.image_path,
    })).filter((review) => (
      Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5
      && typeof review.name === 'string' && review.name.trim()
      && typeof review.service === 'string' && review.service.trim()
      && typeof review.text === 'string' && review.text.trim()
    ));

    if (reviews.length === 0) {
      reviewStatus.textContent = 'Verified customer reviews will appear here after approval.';
      return;
    }

    reviews.forEach(renderReview);
  } catch {
    reviewStatus.textContent = 'Customer reviews are temporarily unavailable.';
  }
}

loadReviews();



const form = document.querySelector("#review-form");
const feedback = document.querySelector("#review-feedback");
const submit = form.querySelector("button");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  feedback.textContent = "Sending your review…";
  const fields = new FormData(form);
  try {
    await supabaseRequest("testimonials", { data: {
      customer_name: fields.get("name").trim(),
      customer_email: fields.get("email").trim(),
      service_type: fields.get("service").trim(),
      rating: Number(fields.get("rating")),
      review: fields.get("review").trim(),
      review_consent: fields.has("consent"),
    } });
    form.reset();
    feedback.textContent = "Thank you. Your review was submitted for verification.";
  } catch {
    feedback.textContent = "Your review could not be confirmed. Please try again.";
  } finally {
    submit.disabled = false;
  }
});
