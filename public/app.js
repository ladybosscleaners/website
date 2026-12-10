const menu = document.querySelector('#menu');
const brandVideo = document.querySelector('.brand-video');
const careersPath = '/careers/';
const testimonialsPath = '/testimonials/';

// Add links to the shared navigation used by the static Ladyboss pages.
for (const links of document.querySelectorAll('header nav, footer div')) {
  const reviews = links.querySelector('a[href="/#reviews"]');
  if (reviews && !links.querySelector(`a[href="${testimonialsPath}"]`)) {
    const testimonials = document.createElement('a');
    testimonials.href = testimonialsPath;
    testimonials.textContent = 'Testimonials';
    reviews.after(testimonials);
  }

  if (links.querySelector(`a[href="${careersPath}"]`)) continue;
  const contact = links.querySelector('a[href="/contacts/"]');
  if (!contact) continue;
  const careers = document.createElement('a');
  careers.href = careersPath;
  careers.textContent = 'Careers';
  contact.after(careers);
}

if (brandVideo && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  brandVideo.play().catch(() => {
    // The poster remains visible if the browser blocks playback.
  });
}

menu.onclick = () => {
  const open = menu.getAttribute('aria-expanded') === 'true';
  menu.setAttribute('aria-expanded', String(!open));
  document.querySelector('nav').classList.toggle('open', !open);
};
// The booking form is handled by /booking.js.

const gallery = document.querySelector('#see-the-difference');
if (gallery) {
  const stage = gallery.querySelector('.comparison-stage');
  const range = gallery.querySelector('.comparison-range');
  const pairs = [...gallery.querySelectorAll('.comparison-pair')];
  const categories = [...gallery.querySelectorAll('[data-example]')];
  const previous = gallery.querySelector('[data-step="-1"]');
  const next = gallery.querySelector('[data-step="1"]');
  const title = gallery.querySelector('.comparison-title');
  const position = gallery.querySelector('.comparison-position');
  let current = 0;

  function updateDivider() {
    stage.style.setProperty('--split', `${range.value}%`);
    range.setAttribute('aria-valuetext', `${range.value}% before, ${100 - range.value}% after`);
  }

  function selectExample(index) {
    pairs[current].hidden = true;
    categories[current].setAttribute('aria-pressed', 'false');
    current = index;
    const { label } = pairs[current].dataset;
    pairs[current].hidden = false;
    categories[current].setAttribute('aria-pressed', 'true');
    title.textContent = label;
    position.textContent = `${current + 1} of ${pairs.length}`;
    range.value = 50;
    range.setAttribute('aria-label', `Compare ${label.toLowerCase()} before and after cleaning`);
    previous.disabled = current === 0;
    next.disabled = current === pairs.length - 1;
    updateDivider();
  }

  categories.forEach((button, index) => {
    button.addEventListener('click', () => selectExample(index));
  });
  previous.addEventListener('click', () => selectExample(current - 1));
  next.addEventListener('click', () => selectExample(current + 1));
  range.addEventListener('input', updateDivider);
  updateDivider();
  gallery.querySelectorAll('[hidden]:not(.comparison-pair)').forEach(element => {
    element.hidden = false;
  });
}

// Back-to-top button: appears after scrolling down about one screen.
const toTop = document.createElement('button');
toTop.type = 'button';
toTop.className = 'to-top';
toTop.setAttribute('aria-label', 'Back to top');
toTop.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
toTop.addEventListener('click', () => {
  // Smooth scrolling (and its reduced-motion opt-out) comes from style.css.
  window.scrollTo({ top: 0 });
  // Keyboard users continue from the top too, not from the hidden button.
  document.querySelector('.brand')?.focus({ preventScroll: true });
});
const updateToTop = () => toTop.classList.toggle('visible', window.scrollY > window.innerHeight * 0.8);
window.addEventListener('scroll', updateToTop, { passive: true });
document.body.append(toTop);
updateToTop();
