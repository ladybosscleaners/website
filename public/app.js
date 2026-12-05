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
document.querySelectorAll('#booking form').forEach(form => {
  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    const area = data.get('area');
    const areaSummary = area ? ', ' + area + ' sq ft' : '';
    form.querySelector('output').textContent = 'Demo request preview: ' + data.get('service') + ' at ' + data.get('address') + areaSummary + '. No appointment has been scheduled.';
  };
});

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
