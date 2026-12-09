export function normalizePath(path = '') {
  let normalized = String(path).trim().replace(/\\/g, '/');
  if (!normalized.startsWith('/')) normalized = `/${normalized}`;
  normalized = normalized.replace(/\/{2,}/g, '/');
  if (normalized.length > 1) normalized = normalized.replace(/\/+$/, '');
  normalized = normalized.replace(/\.html?$/i, '');
  return normalized || '/';
}

export function isWithinPath(path, folder) {
  const normalizedPath = normalizePath(path);
  const normalizedFolder = normalizePath(folder);
  return normalizedFolder === '/'
    || normalizedPath === normalizedFolder
    || normalizedPath.startsWith(`${normalizedFolder}/`);
}

export function humanizeSlug(slug = '') {
  return String(slug)
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase());
}

export function detectLocale(path, locales = []) {
  const normalizedPath = normalizePath(path);
  const explicit = locales
    .map((locale) => normalizePath(locale.prefix))
    .filter((prefix) => prefix !== '/')
    .sort((a, b) => b.length - a.length)
    .find((prefix) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`));

  if (explicit) return explicit;
  const firstSegment = normalizedPath.split('/').filter(Boolean)[0] || '';
  return /^[a-z]{2}(?:-[a-z]{2,4})?$/i.test(firstSegment) ? `/${firstSegment}` : '';
}

export function groupPagesByLocale(pages, locales = []) {
  const groups = new Map();
  for (const page of pages) {
    const locale = detectLocale(page.path, locales);
    if (!groups.has(locale)) groups.set(locale, []);
    groups.get(locale).push(page);
  }
  return groups;
}

export function resolvePageLabel(page) {
  return page.breadcrumbTitle
    || page.navTitle
    || page.h1
    || humanizeSlug(normalizePath(page.path).split('/').filter(Boolean).at(-1) || '');
}

export function buildTrail(page, pageIndex, variant = 'default', localePrefix = '', localeConfig = {}) {
  const pagePath = normalizePath(page.path);
  const segments = pagePath.split('/').filter(Boolean);
  const localeSegments = localePrefix ? normalizePath(localePrefix).split('/').filter(Boolean).length : 0;
  const homePagePath = normalizePath(`${localePrefix}/index`);
  const homePage = pageIndex.get(homePagePath);
  const trail = [];

  if (homePage) {
    trail.push({
      path: homePagePath,
      label: homePage.homeLabel || localeConfig.homeLabel || 'Home',
      isCurrent: false,
    });
  }

  const pageSegments = segments.slice(localeSegments);
  for (let index = 0; index < pageSegments.length; index += 1) {
    const segmentPath = normalizePath(`${localePrefix}/${pageSegments.slice(0, index + 1).join('/')}`);
    if (segmentPath === homePagePath) continue;
    if (segmentPath === pagePath && variant === 'no-current') continue;

    const ancestor = pageIndex.get(segmentPath);
    if (!ancestor) continue;
    trail.push({
      path: segmentPath,
      label: resolvePageLabel(ancestor),
      isCurrent: segmentPath === pagePath,
    });
  }

  return trail;
}
