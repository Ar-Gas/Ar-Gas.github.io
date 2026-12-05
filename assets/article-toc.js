const outline = document.querySelector('.article-toc');
const panel = document.querySelector('#article-outline');
const toggle = outline.querySelector('button');
const body = document.querySelector('.reading .prose');
const sections = [...panel.querySelectorAll('a[href^="#"]')].map(link => ({
  link,
  item: link.closest('li'),
  heading: document.getElementById(decodeURIComponent(link.hash.slice(1)))
})).filter(section => section.heading);

toggle.hidden = false;
toggle.addEventListener('click', () => {
  const closed = outline.classList.toggle('is-closed');
  toggle.textContent = closed ? '展开' : '收起';
  toggle.setAttribute('aria-expanded', String(!closed));
  panel.inert = closed;
  resizeOutline();
});

function resizeOutline() {
  // A long outline scrolls with the page until its last entry fits in view.
  outline.style.setProperty('--outline-top', Math.min(16, innerHeight - outline.offsetHeight - 16) + 'px');
}

let previous = -2;
function update() {
  const line = 40;
  let active = -1;
  for (let i = 0; i < sections.length; i++) {
    if (sections[i].heading.getBoundingClientRect().top > line) break;
    active = i;
  }
  if (body.getBoundingClientRect().bottom <= line) active = sections.length;
  if (active === previous) return;
  previous = active;
  const before = body.getBoundingClientRect().top;
  const current = sections[active]?.item;
  for (const [i, section] of sections.entries()) {
    // Keep parent labels while the reader is inside one of their subsections.
    section.item.hidden = i < active && !(current && section.item.contains(current));
    if (i === active) section.link.setAttribute('aria-current', 'location');
    else section.link.removeAttribute('aria-current');
  }
  resizeOutline();
  if (matchMedia('(max-width: 899px)').matches && before < line) {
    const shift = body.getBoundingClientRect().top - before;
    if (shift) window.scrollBy({top: shift, behavior: 'instant'});
  }
}

let pending = false;
function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; update(); });
}
window.addEventListener('scroll', schedule, {passive: true});
const geometry = new ResizeObserver(() => { resizeOutline(); schedule(); });
geometry.observe(body);
geometry.observe(outline);
window.addEventListener('resize', () => { resizeOutline(); schedule(); });
window.addEventListener('pageshow', schedule);
resizeOutline();
update();
