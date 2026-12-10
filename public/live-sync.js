import { supabaseRequest } from "/supabase.js";
import { openPhotoViewer } from "/photo-viewer.js";

const STORAGE_PUBLIC_BASE =
  "https://eelyfumdhmbepgdrymwl.supabase.co/storage/v1/object/public/testimonial-photos/";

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

function shownPhotoUrls(photos) {
  return Array.isArray(photos)
    ? photos
        .filter((path) => typeof path === "string" && /^customer\/[0-9a-f]{32}\.jpg$/.test(path))
        .map((path) => `${STORAGE_PUBLIC_BASE}${path}`)
    : [];
}

async function syncHomepageReviews() {
  const section = document.querySelector("#reviews");
  if (!section) return;

  let rows = [];
  try {
    rows = await supabaseRequest("testimonials", {
      query: {
        select:
          "display_name,customer_location,service_type,rating,review,photo_consent,image_path,image_url,photos,review_date,created_at",
        order: "review_date.desc,created_at.desc",
        limit: "3",
      },
    });
  } catch {
    try {
      rows = await supabaseRequest("testimonials", {
        query: {
          select: "display_name,service_type,rating,review,photo_consent,image_path,created_at",
          order: "created_at.desc",
          limit: "3",
        },
      });
    } catch {
      return;
    }
  }

  const valid = (rows || []).filter(
    (r) =>
      Number.isInteger(r.rating) &&
      r.rating >= 1 &&
      r.rating <= 5 &&
      typeof r.display_name === "string" &&
      r.display_name.trim() &&
      typeof r.review === "string" &&
      r.review.trim(),
  );

  if (!valid.length) return;

  const grid = document.createElement("div");
  grid.className = "home-reviews-grid";

  for (const r of valid) {
    const card = document.createElement("article");
    card.className = "home-review-card";

    const header = document.createElement("div");
    header.className = "home-review-head";

    const photo = r.photo_consent === true ? resolvePhotoUrl(r.image_url, r.image_path) : null;
    if (photo) {
      const img = document.createElement("img");
      img.src = photo;
      img.alt = `Photo shared by ${r.display_name}`;
      img.width = 48;
      img.height = 48;
      img.loading = "lazy";
      header.appendChild(img);
    }

    const metaWrap = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = r.display_name;
    metaWrap.appendChild(name);

    if (r.customer_location) {
      const loc = document.createElement("span");
      loc.className = "home-review-loc";
      loc.textContent = ` · ${r.customer_location}`;
      metaWrap.appendChild(loc);
    }

    const service = document.createElement("div");
    service.className = "home-review-service";
    service.textContent = r.service_type || "";
    metaWrap.appendChild(service);

    header.appendChild(metaWrap);
    card.appendChild(header);

    const stars = document.createElement("p");
    stars.className = "home-review-stars";
    stars.textContent = "★".repeat(r.rating) + "☆".repeat(5 - r.rating);
    stars.setAttribute("aria-label", `${r.rating} out of 5 stars`);
    card.appendChild(stars);

    const quote = document.createElement("p");
    quote.textContent = r.review;
    card.appendChild(quote);

    const photos = shownPhotoUrls(r.photos);
    if (photos.length) {
      const gallery = document.createElement("div");
      gallery.className = "home-review-gallery";
      const viewerPhotos = photos.map((src, index) => ({
        src,
        alt: `Cleaning photo ${index + 1} from ${r.display_name}`,
      }));
      photos.forEach((src, index) => {
        const label = `Cleaning photo ${index + 1} from ${r.display_name}`;
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-label", `View ${label}`);
        const img = document.createElement("img");
        img.src = src;
        img.alt = label;
        img.width = 64;
        img.height = 64;
        img.loading = "lazy";
        button.append(img);
        button.addEventListener("click", () => openPhotoViewer(viewerPhotos, index));
        gallery.append(button);
      });
      card.appendChild(gallery);
    }

    grid.appendChild(card);
  }

  const cta = section.querySelector("p:last-of-type");
  if (cta) section.insertBefore(grid, cta);
  else section.appendChild(grid);
}

async function syncWebsiteContent() {
  const main = document.querySelector("#main");
  if (!main) return;

  let entries = [];
  try {
    entries = await supabaseRequest("website_content", {
      query: {
        select: "section_key,title,description,image_url",
        order: "section_key.desc",
      },
    });
  } catch {
    return;
  }

  if (!Array.isArray(entries) || !entries.length) return;

  const extra = [];
  for (const item of entries) {
    if (!item || typeof item.section_key !== "string") continue;

    if (item.section_key === "homepage-announcement" && item.description) {
      // The whole banner is a link to the booking form.
      const banner = document.createElement("a");
      banner.className = "live-banner";
      banner.href = document.querySelector("#booking") ? "#booking" : "/#booking";
      const strong = document.createElement("strong");
      strong.textContent = item.title ? `${item.title}: ` : "";
      const text = document.createElement("span");
      text.textContent = item.description;
      const words = document.createElement("p");
      words.append(strong, text);
      if (typeof item.image_url === "string" && /^https:\/\//.test(item.image_url)) {
        const img = document.createElement("img");
        img.src = item.image_url;
        img.alt = item.title || "";
        img.className = /#fit=contain$/.test(item.image_url) ? "live-banner-img fit-contain" : "live-banner-img";
        banner.classList.add("has-image");
        banner.append(img);
      }
      const cta = document.createElement("span");
      cta.className = "live-banner-cta";
      cta.textContent = "Book now \u2192";
      banner.append(words, cta);
      main.prepend(banner);
    } else if (item.section_key === "hero-summary" && item.description) {
      const heroP = main.querySelector(".hero article p");
      if (heroP) heroP.textContent = item.description;
    } else if (item.section_key === "reviews-intro" && item.description) {
      const revP = main.querySelector("#reviews > p");
      if (revP) revP.textContent = item.description;
    } else if (item.title || item.description) {
      extra.push(item);
    }
  }

  if (extra.length) {
    const section = document.createElement("section");
    section.id = "updates";
    const heading = document.createElement("h2");
    heading.textContent = "Latest updates";
    const grid = document.createElement("div");
    grid.className = "live-content-grid";

    for (const item of extra) {
      const card = document.createElement("article");
      card.className = "home-review-card";
      if (typeof item.image_url === "string" && /^https:\/\//.test(item.image_url)) {
        const img = document.createElement("img");
        img.src = item.image_url;
        img.alt = item.title || "";
        img.loading = "lazy";
        img.className = /#fit=contain$/.test(item.image_url) ? "live-content-img fit-contain" : "live-content-img";
        card.appendChild(img);
      }
      if (item.title) {
        const h3 = document.createElement("h3");
        h3.textContent = item.title;
        card.appendChild(h3);
      }
      if (item.description) {
        const p = document.createElement("p");
        p.textContent = item.description;
        card.appendChild(p);
      }
      grid.appendChild(card);
    }

    section.append(heading, grid);
    const areas = document.querySelector("#areas");
    if (areas) main.insertBefore(section, areas);
    else main.appendChild(section);
  }
}

syncHomepageReviews();
syncWebsiteContent();
