const rail = document.querySelector('.chapter-rail');
const bar = document.querySelector('.chapter-bar');
const chapterList = rail.querySelector('.chapters');
const menu = bar.querySelector('details');
const links = [...rail.querySelectorAll('.chapters a')];
const mobileLinks = [...bar.querySelectorAll('.chapters a')];
const headings = links.map(link => document.getElementById(decodeURIComponent(link.hash.slice(1))));
const position = bar.querySelector('.chapter-position');
let current = -1;

function revealChapter() {
  if (current < 0 || !chapterList.clientHeight) return;
  const bounds = chapterList.getBoundingClientRect();
  const link = links[current].getBoundingClientRect();
  if (link.top < bounds.top || link.bottom > bounds.bottom) {
    chapterList.scrollTop += link.top - bounds.top - (bounds.height - link.height) / 2;
  }
}

function updateChapter() {
  const reading = headings[0] && headings[0].getBoundingClientRect().top <= 65;
  bar.classList.toggle('is-reading', Boolean(reading));
  if (!reading) menu.open = false;
  const threshold = bar.offsetHeight + 32;
  let next = 0;
  headings.forEach((heading, index) => {
    if (heading && heading.getBoundingClientRect().top <= threshold) next = index;
  });
  if (next === current) return;
  if (current >= 0) {
    links[current].removeAttribute('aria-current');
    mobileLinks[current].removeAttribute('aria-current');
  }
  current = next;
  links[next].setAttribute('aria-current', 'location');
  mobileLinks[next].setAttribute('aria-current', 'location');
  revealChapter();
  position.textContent = [...links[next].children].map(part => part.textContent.trim()).join('　');
}

let pending = false;
function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; updateChapter(); });
}

bar.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link) return;
  menu.open = false;
  const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
  if (target) {
    target.setAttribute('tabindex', '-1');
    target.focus({preventScroll: true});
  }
});
document.addEventListener('pointerdown', event => {
  if (menu.open && !bar.contains(event.target)) menu.open = false;
});
document.addEventListener('keydown', event => {
  if (menu.open && event.key === 'Escape') {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});
const geometry = new ResizeObserver(() => {
  schedule();
  revealChapter();
});
geometry.observe(chapterList);
geometry.observe(document.querySelector('.main-article'));
window.addEventListener('scroll', schedule, {passive: true});
window.addEventListener('resize', schedule);
window.addEventListener('pageshow', schedule);
updateChapter();
