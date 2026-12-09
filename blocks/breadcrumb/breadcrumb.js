export default function decorate(block) {
  const list = block.querySelector('ol, ul');
  if (!list) {
    block.remove();
    return;
  }
  const items = [...list.children];
  const last = items[items.length - 1];
  if (last && !last.querySelector('a')) last.setAttribute('aria-current', 'page');

  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', 'Breadcrumb');
  nav.append(list);
  block.replaceChildren(nav);
}
