const outline = document.querySelector('.article-toc');
const panel = document.querySelector('#article-outline');
const toggle = outline.querySelector('button');
const body = document.querySelector('.reading .prose');
const sections = [...panel.querySelectorAll('a[href^="#"]')].map(link => ({
  link,
  item: link.closest('li'),
  heading: document.getElementById(decodeURIComponent(link.hash.slice(1)))
})).filter(section => section.heading);

const mobile = matchMedia('(max-width: 899px)');
const drawer = document.querySelector('#mobile-outline');
const trigger = document.querySelector('.mobile-outline-trigger');

function syncLayout() {
  if (mobile.matches) {
    drawer.append(panel);
    panel.inert = false;
  } else {
    if (drawer.open) drawer.close();
    outline.append(panel);
    panel.inert = outline.classList.contains('is-closed');
  }
  previous = -2;
  update();
}

trigger.hidden = false;
trigger.addEventListener('click', () => {
  drawer.showModal();
  trigger.setAttribute('aria-expanded', 'true');
});
drawer.addEventListener('close', () => trigger.setAttribute('aria-expanded', 'false'));
drawer.querySelector('button').addEventListener('click', () => drawer.close());
drawer.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (link) {
    drawer.close();
    const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    if (target) {
      target.setAttribute('tabindex', '-1');
      target.focus({preventScroll: true});
    }
  } else if (event.target === drawer && event.clientX >= drawer.getBoundingClientRect().right) {
    drawer.close();
  }
});
mobile.addEventListener('change', syncLayout);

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
  const current = sections[active]?.item;
  for (const [i, section] of sections.entries()) {
    // Keep parent labels while the reader is inside one of their subsections.
    section.item.hidden = !mobile.matches && i < active && !(current && section.item.contains(current));
    if (i === active) section.link.setAttribute('aria-current', 'location');
    else section.link.removeAttribute('aria-current');
  }
  resizeOutline();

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
syncLayout();
