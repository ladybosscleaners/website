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
    const response = await fetch('/testimonials/reviews.json');
    if (!response.ok) throw new Error('Reviews request failed');

    const reviews = (await response.json()).filter((review) => (
      review?.approved === true
      && Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5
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
