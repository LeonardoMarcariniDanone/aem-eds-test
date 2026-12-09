/**
 * Groups the authored banner rows into its photo and promise panel.
 * @param {Element} block The banner block element
 */
export default function decorate(block) {
  const rows = [...block.children];
  const mediaRow = rows.shift();
  if (!mediaRow) return;

  block.closest('.section')?.classList.add('full-bleed');

  const imageCells = [...mediaRow.children].filter((cell) => cell.querySelector('picture'));
  const photoCell = imageCells.find((cell) => cell.querySelectorAll('picture').length === 1)
    || imageCells[0];
  const brandCell = imageCells.find((cell) => cell !== photoCell);

  const layout = document.createElement('div');
  layout.className = 'banner-our-promise-layout';

  const photo = document.createElement('div');
  photo.className = 'banner-our-promise-photo';
  if (photoCell) photo.append(photoCell);

  const content = document.createElement('div');
  content.className = 'banner-our-promise-content';
  if (brandCell) {
    brandCell.classList.add('banner-brand-art');
    content.append(brandCell);
  }

  let textRowCount = 0;
  rows.forEach((row) => {
    const cells = [...row.children].filter((cell) => (
      cell.textContent.trim() || cell.querySelector('picture, a[href], ul, ol')
    ));
    const hasList = row.querySelector('ul, ol');
    const hasActions = [...row.querySelectorAll('a[href]')].some((link) => (
      link.classList.contains('button') || link.closest('strong, em')
    ));
    const hasPlainLink = row.querySelector('a[href]');

    if (hasList) row.classList.add('banner-row-features');
    else if (row.querySelector('picture')) row.classList.add('banner-panel-background');
    else if (hasActions) {
      row.classList.add('banner-row-actions');
      row.querySelectorAll('a.button').forEach((button) => button.classList.add('tilt'));
    } else if (hasPlainLink) row.classList.add('banner-row-note');
    else {
      textRowCount += 1;
      row.classList.add(textRowCount === 1 ? 'banner-row-headline' : 'banner-row-copy');
    }

    row.classList.add('banner-row');
    const rowContent = document.createElement('div');
    rowContent.className = 'banner-row-content';
    rowContent.append(...cells);
    row.replaceChildren(rowContent);
    content.append(row);
  });

  layout.append(photo, content);
  block.replaceChildren(layout);
}
