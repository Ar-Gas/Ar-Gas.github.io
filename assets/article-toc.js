const sidebar = document.querySelector('.article-toc');
const panel = sidebar.querySelector('.toc-panel');
const toggle = sidebar.querySelector('.toc-tab');
toggle.hidden = false;

function setOpen(open) {
  sidebar.classList.toggle('is-closed', !open);
  panel.inert = !open;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? '收起目录' : '展开目录');
}

toggle.addEventListener('click', () => setOpen(panel.inert));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !panel.inert) {
    setOpen(false);
    toggle.focus({preventScroll: true});
  }
});
panel.addEventListener('click', event => {
  if (event.target.closest('a') && matchMedia('(max-width: 959px)').matches) {
    setOpen(false);
  }
});
