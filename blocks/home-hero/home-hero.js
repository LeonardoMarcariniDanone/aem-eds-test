function buildCarousel(source, phrases, phraseOutput) {
  const pictures = [...source.querySelectorAll('picture')];
  const carousel = document.createElement('div');
  carousel.className = 'home-hero-carousel';
  carousel.setAttribute('role', 'group');
  carousel.setAttribute('aria-roledescription', 'carousel');
  carousel.setAttribute('aria-label', 'Featured family photos');

  const slides = pictures.map((picture, index) => {
    const slide = document.createElement('div');
    slide.className = 'home-hero-slide';
    slide.setAttribute('role', 'group');
    slide.setAttribute('aria-roledescription', 'slide');
    slide.setAttribute('aria-label', `${index + 1} of ${pictures.length}`);
    slide.hidden = index > 0;
    slide.append(picture);

    if (index === 0) {
      const image = picture.querySelector('img');
      if (image) {
        image.loading = 'eager';
        image.fetchPriority = 'high';
      }
    }

    carousel.append(slide);
    return slide;
  });

  if (!slides.length) return carousel;

  const controls = document.createElement('div');
  controls.className = 'home-hero-carousel-controls';
  const indicators = [];
  let activeIndex = 0;
  let phraseIndex = 0;
  let timer;
  let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const showSlide = (index) => {
    activeIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) => {
      slide.hidden = slideIndex !== activeIndex;
      if (indicators[slideIndex]) {
        indicators[slideIndex].setAttribute('aria-pressed', String(slideIndex === activeIndex));
      }
    });
  };

  const showPhrase = (index) => {
    if (!phraseOutput || !phrases.length) return;
    phraseIndex = (index + phrases.length) % phrases.length;
    phraseOutput.textContent = phrases[phraseIndex];
  };

  const advance = () => {
    showSlide(activeIndex + 1);
    showPhrase(phraseIndex + 1);
  };

  const stop = () => {
    window.clearInterval(timer);
    timer = undefined;
  };

  const start = () => {
    if (!paused && !timer) timer = window.setInterval(advance, 6000);
  };

  if (slides.length > 1) {
    slides.forEach((slide, index) => {
      const indicator = document.createElement('button');
      indicator.type = 'button';
      indicator.className = 'home-hero-carousel-indicator';
      indicator.setAttribute('aria-label', `Show photo ${index + 1}`);
      indicator.setAttribute('aria-pressed', String(index === activeIndex));
      indicator.addEventListener('click', () => {
        showSlide(index);
        showPhrase(index);
      });
      indicators.push(indicator);
      controls.append(indicator);
    });
  }

  if (slides.length > 1 || phrases.length > 1) {
    const playback = document.createElement('button');
    playback.type = 'button';
    playback.className = 'home-hero-carousel-playback';
    playback.textContent = paused ? 'Play' : 'Pause';
    playback.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
    playback.addEventListener('click', () => {
      paused = !paused;
      playback.textContent = paused ? 'Play' : 'Pause';
      playback.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
      if (paused) stop();
      else start();
    });
    controls.append(playback);
    carousel.append(controls);
  }

  carousel.addEventListener('mouseenter', stop);
  carousel.addEventListener('mouseleave', start);
  carousel.addEventListener('focusin', stop);
  carousel.addEventListener('focusout', (event) => {
    if (!carousel.contains(event.relatedTarget) && !carousel.matches(':hover')) start();
  });

  start();
  return carousel;
}

/**
 * Places the authored rows into the hero panel and photo carousel.
 * @param {Element} block The home-hero block element
 */
export default function decorate(block) {
  const rows = [...block.children];
  const firstRow = rows.shift();
  if (!firstRow) return;

  block.closest('.section')?.classList.add('full-bleed');

  const firstRowCells = [...firstRow.children];
  const heading = firstRow.querySelector('h1, h2, h3');
  const headingCell = firstRowCells.find((cell) => heading && cell.contains(heading));
  const imageCell = firstRowCells.find((cell) => cell !== headingCell && cell.querySelector('picture'));
  const phraseRow = rows[0];
  const phrases = phraseRow
    ? phraseRow.textContent.split(',').map((phrase) => phrase.trim()).filter(Boolean)
    : [];
  const phraseOutput = document.createElement('span');
  phraseOutput.className = 'home-hero-phrase';
  phraseOutput.textContent = phrases[0] || '';

  const layout = document.createElement('div');
  layout.className = 'home-hero-layout';
  const panel = document.createElement('div');
  panel.className = 'home-hero-panel';

  if (headingCell) {
    const headingContent = document.createElement('div');
    headingContent.className = 'home-hero-heading';
    while (headingCell.firstChild) headingContent.append(headingCell.firstChild);
    if (heading) heading.append(' ', phraseOutput);
    panel.append(headingContent);
  }

  if (phraseRow && phrases.length) rows.shift();
  if (imageCell) layout.append(buildCarousel(imageCell, phrases, phraseOutput));

  rows.forEach((row) => {
    const cells = [...row.children].filter((cell) => (
      cell.textContent.trim() || cell.querySelector('picture, a[href], ul, ol')
    ));
    const pictureCount = row.querySelectorAll('picture').length;
    const hasActions = [...row.querySelectorAll('a[href]')].some((link) => (
      link.classList.contains('button') || link.closest('strong, em')
    ));

    if (pictureCount > 1) row.classList.add('home-hero-food');
    else if (pictureCount === 1) row.classList.add('home-hero-background');
    else if (hasActions) {
      row.classList.add('home-hero-actions');
      row.querySelectorAll('a.button').forEach((button) => button.classList.add('tilt'));
    } else row.classList.add('home-hero-copy');

    row.classList.add('home-hero-panel-row');
    row.replaceChildren(...cells);
    panel.append(row);
  });

  layout.prepend(panel);
  block.replaceChildren(layout);
}
