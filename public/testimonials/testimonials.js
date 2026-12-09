import { supabaseRequest } from "/supabase.js";
import { openPhotoViewer } from "/photo-viewer.js";
import { cropProfilePhoto } from "/photo-cropper.js";

const STORAGE_PUBLIC_BASE =
  "https://eelyfumdhmbepgdrymwl.supabase.co/storage/v1/object/public/testimonial-photos/";
const PAGE_SIZE = 6;
const reviewControls = document.querySelector("#review-controls");
const reviewService = document.querySelector("#review-service");
const reviewStatus = document.querySelector("#review-status");
const reviewGrid = document.querySelector("#review-grid");
const moreReviews = document.querySelector("#more-reviews");
const reviewCard = document.querySelector("#review-card");

const form = document.querySelector("#review-form");
const feedback = document.querySelector("#review-feedback");
const submit = document.querySelector("#submit-review");
const ratingValue = document.querySelector("#rating-value");
const ratingInputs = [...document.querySelectorAll('input[name="rating"]')];
const photoInput = document.querySelector("#review-photos");
const photoList = document.querySelector("#review-photo-list");

const SUPABASE_URL = "https://eelyfumdhmbepgdrymwl.supabase.co";
const PUBLISHABLE_KEY = "sb_publishable_5xNiOBY09IPWsHo3Z2zjww_XFn5Xlwo";
const MAX_PHOTOS = 6;
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
let selectedPhotos = [];
let profilePhoto = null;
let profileOriginal = null;
const profileEdit = document.querySelector("#review-profile-edit");
const profileButton = document.querySelector("#review-profile-button");
const profileStatus = document.querySelector("#review-profile-status");
const photosButton = document.querySelector("#review-photos-button");
const photosStatus = document.querySelector("#review-photos-status");
const profileInput = document.querySelector("#review-profile-photo");
const profilePreview = document.querySelector("#review-profile-preview");
const profileRemove = document.querySelector("#review-profile-remove");
const profilePlaceholder = profilePreview ? profilePreview.innerHTML : "";

class PhotoUploadError extends Error {}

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
  openPhotoViewer([{ src, alt }], 0);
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

    const gallery = card.querySelector(".review-gallery");
    if (gallery && review.photos.length) {
      const viewerPhotos = review.photos.map((src, index) => ({
        src,
        alt: `Cleaning photo ${index + 1} from ${review.name}`,
      }));
      review.photos.forEach((src, index) => {
        const button = document.createElement("button");
        button.type = "button";
        const label = `Cleaning photo ${index + 1} from ${review.name}`;
        button.setAttribute("aria-label", `View ${label}`);
        const img = document.createElement("img");
        img.src = src;
        img.alt = label;
        img.width = 76;
        img.height = 76;
        img.loading = "lazy";
        button.append(img);
        button.addEventListener("click", () => openPhotoViewer(viewerPhotos, index));
        gallery.append(button);
      });
      gallery.hidden = false;
    }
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
          "display_name,customer_location,service_type,rating,review,photo_consent,image_path,image_url,photos,review_date,created_at",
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
        photos: Array.isArray(row.photos)
          ? row.photos
              .filter((path) => typeof path === "string" && /^customer\/[0-9a-f]{32}\.jpg$/.test(path))
              .map((path) => `${STORAGE_PUBLIC_BASE}${path}`)
          : [],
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

function renderSelectedPhotos() {
  const count = selectedPhotos.length;
  if (photosStatus) {
    photosStatus.textContent = count
      ? `${count} photo${count === 1 ? "" : "s"} selected${count >= MAX_PHOTOS ? " (maximum)" : ""}`
      : "No photos chosen";
  }
  if (photosButton) photosButton.textContent = count ? "Add more photos" : "Choose photos";
  if (photoInput) photoInput.disabled = count >= MAX_PHOTOS;
  if (!photoList) return;
  for (const item of photoList.querySelectorAll("img")) URL.revokeObjectURL(item.src);
  clearElement(photoList);
  selectedPhotos.forEach((file, index) => {
    const item = document.createElement("li");
    const img = document.createElement("img");
    img.src = URL.createObjectURL(file);
    img.alt = `Selected photo ${index + 1}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Remove photo ${index + 1}`);
    remove.addEventListener("click", () => {
      selectedPhotos.splice(index, 1);
      renderSelectedPhotos();
    });
    item.append(img, remove);
    photoList.append(item);
  });
}

if (photoInput) {
  photoInput.addEventListener("change", () => {
    const incoming = [...photoInput.files];
    photoInput.value = "";
    const tooBig = incoming.filter((file) => file.size > MAX_SOURCE_BYTES);
    const usable = incoming.filter((file) => file.size <= MAX_SOURCE_BYTES && file.type.startsWith("image/"));
    const room = MAX_PHOTOS - selectedPhotos.length;
    selectedPhotos = selectedPhotos.concat(usable.slice(0, Math.max(0, room)));
    renderSelectedPhotos();
    if (usable.length > room) {
      feedback.textContent = `You can add up to ${MAX_PHOTOS} photos. Extra photos were left out.`;
    } else if (tooBig.length) {
      feedback.textContent = "Some photos were larger than 25 MB and were left out.";
    } else {
      feedback.textContent = "";
    }
  });
}

function renderProfilePhoto() {
  if (!profilePreview) return;
  const old = profilePreview.querySelector("img");
  if (old) URL.revokeObjectURL(old.src);
  if (profilePhoto) {
    const img = document.createElement("img");
    img.src = URL.createObjectURL(profilePhoto);
    img.alt = "";
    profilePreview.replaceChildren(img);
  } else {
    profilePreview.innerHTML = profilePlaceholder;
  }
  if (profileRemove) profileRemove.hidden = !profilePhoto;
  if (profileEdit) profileEdit.hidden = !profileOriginal;
  if (profileButton) profileButton.textContent = profilePhoto ? "Change photo" : "Choose photo";
  if (profileStatus) {
    profileStatus.textContent = profilePhoto && profileOriginal ? `${profileOriginal.name} (cropped)` : "No photo chosen";
  }
}

if (profileInput) {
  profileInput.addEventListener("change", () => {
    const file = profileInput.files[0];
    profileInput.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > MAX_SOURCE_BYTES) {
      feedback.textContent = "Please choose a JPG, PNG or WebP photo under 25 MB.";
      return;
    }
    feedback.textContent = "";
    void editProfilePhoto(file);
  });
}

// Opens the round cropper; keeps the original so the crop can be redone.
async function editProfilePhoto(original) {
  try {
    const cropped = await cropProfilePhoto(original);
    if (!cropped) return;
    profileOriginal = original;
    profilePhoto = cropped;
    renderProfilePhoto();
  } catch (error) {
    feedback.textContent = error instanceof Error ? error.message : "This photo could not be opened.";
  }
}

if (profileEdit) {
  profileEdit.addEventListener("click", () => {
    if (profileOriginal) void editProfilePhoto(profileOriginal);
  });
}
if (profileRemove) {
  profileRemove.addEventListener("click", () => {
    profilePhoto = null;
    profileOriginal = null;
    renderProfilePhoto();
  });
}

// Shrinks a photo to at most 1600px on its longest side and re-encodes it as JPEG.
async function prepareReviewPhoto(file, maxSide = 1600) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoUploadError(`“${file.name}” could not be read. Please use a JPG, PNG or WebP photo.`);
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new PhotoUploadError(`“${file.name}” could not be prepared for upload.`);
  return blob;
}

async function uploadReviewPhoto(blob) {
  const path = `pending/${crypto.randomUUID()}.jpg`;
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/review-submissions/${path}`, {
    method: "POST",
    headers: { apikey: PUBLISHABLE_KEY, "Content-Type": "image/jpeg", "x-upsert": "false" },
    body: blob,
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new PhotoUploadError("A photo could not be uploaded. Please try again.");
  return path;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity() || submit.disabled) return;
  submit.disabled = true;
  feedback.textContent = "Sending your review…";
  const fields = new FormData(form);
  try {
    let profilePath = null;
    if (profilePhoto) {
      feedback.textContent = "Uploading your profile photo…";
      profilePath = await uploadReviewPhoto(await prepareReviewPhoto(profilePhoto, 800));
    }
    const photoPaths = [];
    for (const [index, file] of selectedPhotos.entries()) {
      feedback.textContent = `Uploading photo ${index + 1} of ${selectedPhotos.length}…`;
      photoPaths.push(await uploadReviewPhoto(await prepareReviewPhoto(file)));
    }
    feedback.textContent = "Sending your review…";
    await supabaseRequest("testimonials", {
      data: {
        customer_name: String(fields.get("name") || "").trim(),
        customer_email: String(fields.get("email") || "").trim(),
        service_type: String(fields.get("service") || "").trim(),
        rating: Number(fields.get("rating")),
        review: String(fields.get("review") || "").trim(),
        review_consent: fields.has("consent"),
        ...(photoPaths.length ? { submitted_photos: photoPaths } : {}),
        ...(profilePath ? { submitted_profile_photo: profilePath } : {}),
      },
    });
    form.reset();
    selectedPhotos = [];
    renderSelectedPhotos();
    profilePhoto = null;
    profileOriginal = null;
    renderProfilePhoto();
    updateRatingText();
    feedback.textContent = "Thank you! Your review has been submitted and is pending moderator approval.";
  } catch (error) {
    feedback.textContent =
      error instanceof PhotoUploadError
        ? error.message
        : "Your review could not be confirmed. Please try again.";
  } finally {
    submit.disabled = false;
  }
});

loadReviews();
