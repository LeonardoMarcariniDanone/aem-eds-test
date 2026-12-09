// eslint-disable-next-line import/no-unresolved
import DA_SDK from 'https://da.live/nx/utils/sdk.js';
import {
  buildTrail, detectLocale, groupPagesByLocale, isWithinPath, normalizePath,
} from './lib/breadcrumbs.js';
import {
  listPages, listRepositoryContent, readPage, writePage,
} from './lib/da-api.js';

const $ = (selector) => document.querySelector(selector);
const authStatus = $('#auth-status');
const resultsList = $('#results-list');
const buttons = [$('#dry-run'), $('#update')];
const state = {
  token: '', locales: [], context: {}, pageTree: null, pickerPath: '/',
};

function setAuthStatus(message, kind = '') {
  authStatus.textContent = message;
  authStatus.className = `notice ${kind}`.trim();
  authStatus.hidden = false;
}

function updateContextFields() {
  $('#org').value = state.context.org || '';
  $('#repo').value = state.context.repo || '';
}

function readContextFields() {
  return {
    org: state.context.org,
    repo: state.context.repo,
    path: normalizePath($('#current-path').value),
  };
}

function updateButtonState() {
  const context = readContextFields();
  const ready = Boolean(state.token && context.org && context.repo);
  buttons.forEach((button) => {
    button.disabled = !ready || button.dataset.running === 'true';
  });
  $('#select-page').disabled = !ready || $('#select-page').dataset.loading === 'true';
}

function parentPath(path) {
  const segments = normalizePath(path).split('/').filter(Boolean);
  segments.pop();
  return segments.length ? `/${segments.join('/')}` : '/';
}

function pathName(path) {
  return normalizePath(path).split('/').filter(Boolean).at(-1) || '/';
}

function renderPagePicker() {
  const list = $('#picker-list');
  const currentPath = state.pickerPath;
  const folders = state.pageTree.folders.filter((folder) => parentPath(folder) === currentPath);
  const pages = state.pageTree.pages.filter((page) => parentPath(page.path) === currentPath);
  list.replaceChildren();
  $('#picker-location').textContent = currentPath;
  $('#picker-status').textContent = '';

  if (currentPath !== '/') {
    const upButton = document.createElement('button');
    upButton.className = 'picker-entry';
    upButton.type = 'button';
    upButton.textContent = '← Parent folder';
    upButton.addEventListener('click', () => {
      state.pickerPath = parentPath(currentPath);
      renderPagePicker();
    });
    list.append(upButton);
  }

  folders.forEach((folder) => {
    const button = document.createElement('button');
    button.className = 'picker-entry';
    button.type = 'button';
    button.textContent = `📁 ${pathName(folder)}`;
    button.addEventListener('click', () => {
      state.pickerPath = folder;
      renderPagePicker();
    });
    list.append(button);
  });

  pages.forEach((page) => {
    const button = document.createElement('button');
    button.className = 'picker-entry';
    button.type = 'button';
    button.textContent = `📄 ${pathName(page.path)}`;
    button.addEventListener('click', () => {
      $('#current-path').value = page.path;
      $('#page-picker').close();
      updateButtonState();
    });
    list.append(button);
  });

  if (!folders.length && !pages.length) {
    $('#picker-status').textContent = 'No folders or HTML pages in this location.';
  }
}

async function openPagePicker() {
  state.pickerPath = '/';
  state.pageTree = null;
  $('#picker-list').replaceChildren();
  $('#picker-location').textContent = '/';
  $('#picker-status').textContent = 'Loading repository folders and pages…';
  $('#page-picker').showModal();
  $('#select-page').dataset.loading = 'true';
  updateButtonState();

  try {
    state.pageTree = await listRepositoryContent({ ...readContextFields(), token: state.token });
    renderPagePicker();
  } catch (error) {
    $('#picker-status').textContent = `Could not load repository pages: ${error.message}`;
  } finally {
    $('#select-page').dataset.loading = 'false';
    updateButtonState();
  }
}

function appendGroup(label, count) {
  const item = document.createElement('li');
  item.className = 'group-title';
  item.textContent = `📁 ${label || 'Non-localized'} (${count} pages)`;
  resultsList.append(item);
}

function appendResult(path, status, message, trail) {
  const item = document.createElement('li');
  item.className = 'result';
  const line = document.createElement('div');
  line.className = 'result-line';
  const statusElement = document.createElement('span');
  statusElement.className = `result-status ${status === 'error' ? 'failure' : 'success'}`;
  let statusIcon = '✓';
  if (status === 'error') statusIcon = '✗';
  if (status === 'skip') statusIcon = '–';
  statusElement.textContent = statusIcon;
  line.append(statusElement, document.createTextNode(`${path} — ${message}`));
  item.append(line);

  if (trail) {
    const rows = document.createElement('ol');
    rows.className = 'preview-rows';
    trail.forEach((step) => {
      const row = document.createElement('li');
      row.textContent = `${step.isCurrent ? 'Text' : 'Link'}: ${step.label}${step.isCurrent ? '' : ` (${step.path})`}`;
      rows.append(row);
    });
    if (!trail.length) {
      const row = document.createElement('li');
      row.textContent = '(empty breadcrumb)';
      rows.append(row);
    }
    item.append(rows);
  }
  resultsList.append(item);
}

const slugKey = (value = '') => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function parseMetadata(document, key) {
  const normalizedKey = slugKey(key);
  const meta = [...document.querySelectorAll('meta')].find((element) => (
    slugKey(element.getAttribute('name') || element.getAttribute('property') || '') === normalizedKey
  ));
  if (meta) return meta.getAttribute('content')?.trim() || '';

  // DA metadata block: rows of [key, value]; keys may be authored as "Breadcrumb Title".
  const rows = document.querySelectorAll('.metadata > div, .metadata tr');
  const row = [...rows].find((element) => {
    const cells = [...element.children];
    return cells.length >= 2 && slugKey(cells[0].textContent) === normalizedKey;
  });
  return row ? [...row.children][1].textContent.trim() : '';
}

function parsePage(path, html) {
  const document = new DOMParser().parseFromString(html, 'text/html');
  const breadcrumbBlock = [...document.querySelectorAll('*')]
    .find((element) => element.classList?.contains('breadcrumb')) || null;
  const page = {
    path,
    breadcrumbTitle: parseMetadata(document, 'breadcrumb-title'),
    navTitle: parseMetadata(document, 'nav-title'),
    h1: document.querySelector('h1')?.textContent.trim() || '',
    homeLabel: parseMetadata(document, 'breadcrumb-home-label'),
    breadcrumbBlock,
    html,
    document,
  };
  return page;
}

function renderTrail(block, trail) {
  // Plain list inside a single cell: the DA editor schema has no <nav>; the block JS adds it.
  block.replaceChildren();
  const list = document.createElement('ol');

  trail.forEach((step) => {
    const item = document.createElement('li');
    if (step.isCurrent) {
      item.textContent = step.label;
    } else {
      const link = document.createElement('a');
      link.href = step.path;
      link.textContent = step.label;
      item.append(link);
    }
    list.append(item);
  });

  const row = document.createElement('div');
  const cell = document.createElement('div');
  cell.append(list);
  row.append(cell);
  block.append(row);
}

function serializePage(page) {
  return `<!doctype html>\n${page.document.documentElement.outerHTML}`;
}

async function loadLocales() {
  try {
    const configUrl = new URL('../../.da/tools/breadcrumb-config.json', import.meta.url);
    const response = await fetch(configUrl);
    if (response.status === 404) return [];
    if (!response.ok) throw new Error(`Locale config request failed (${response.status})`);
    const config = await response.json();
    if (!Array.isArray(config.locales)) throw new Error('Locale config must contain a locales array');
    return config.locales.filter((locale) => locale?.prefix);
  } catch (error) {
    appendResult('Locale configuration', 'error', `${error.message}; pattern-based locale detection will be used.`);
    return [];
  }
}

function getScope() {
  const type = document.querySelector('input[name="scope"]:checked').value;
  const context = readContextFields();
  if (type === 'current') {
    if (!context.path || context.path === '/') throw new Error('Current page path is required for this scope.');
    return { type, path: context.path };
  }
  if (type === 'folder') {
    const path = normalizePath($('#folder-path').value);
    if (path === '/') throw new Error('Enter a folder path before running this scope.');
    return { type, path };
  }
  return { type };
}

function pageAncestors(path, localePrefix) {
  const segments = normalizePath(path).split('/').filter(Boolean);
  const prefixSegments = localePrefix ? normalizePath(localePrefix).split('/').filter(Boolean).length : 0;
  const ancestors = Array.from(
    { length: Math.max(segments.length - prefixSegments, 0) },
    (_, index) => normalizePath(`${localePrefix}/${segments.slice(0, prefixSegments + index + 1).join('/')}`),
  );
  ancestors.push(normalizePath(`${localePrefix}/index`));
  return ancestors;
}

/* eslint-disable no-restricted-syntax, no-await-in-loop, no-continue */
async function run(dryRun) {
  const context = readContextFields();
  const scope = getScope();
  resultsList.replaceChildren();
  for (const button of buttons) {
    button.dataset.running = 'true';
    button.disabled = true;
  }
  try {
    const pages = await listPages({ ...context, token: state.token });
    const targets = pages.filter((page) => {
      if (scope.type === 'current') return normalizePath(page.path) === scope.path;
      if (scope.type === 'folder') return isWithinPath(page.path, scope.path);
      return true;
    });
    if (!targets.length) {
      appendResult(scope.path || '/', 'error', 'No pages found in the selected scope.');
      return;
    }

    const grouped = groupPagesByLocale(targets, state.locales);
    const pageIndex = new Map();
    const neededPaths = new Set(targets.map((page) => normalizePath(page.path)));
    for (const target of targets) {
      const locale = detectLocale(target.path, state.locales);
      for (const ancestor of pageAncestors(target.path, locale)) neededPaths.add(ancestor);
    }
    const pagePaths = new Set(pages.map((page) => normalizePath(page.path)));

    for (const [locale, localeTargets] of grouped) {
      appendGroup(locale, localeTargets.length);
      const localeConfig = state.locales.find(
        (item) => normalizePath(item.prefix) === locale,
      ) || {};

      for (const path of neededPaths) {
        if (
          detectLocale(path, state.locales) !== locale
          || !pagePaths.has(path)
          || pageIndex.has(path)
        ) continue;
        try {
          const html = await readPage({ ...context, path, token: state.token });
          pageIndex.set(path, parsePage(path, html));
        } catch (error) {
          pageIndex.set(path, { path, readError: error.message });
          if (localeTargets.some((target) => normalizePath(target.path) === path)) {
            appendResult(path, 'error', error.message);
          }
        }
      }

      for (const target of localeTargets) {
        const page = pageIndex.get(normalizePath(target.path));
        if (!page || page.readError) continue;
        if (!page.breadcrumbBlock) {
          appendResult(page.path, 'skip', 'no breadcrumb block');
          continue;
        }

        const variant = page.breadcrumbBlock.classList.contains('no-current') ? 'no-current' : 'default';
        const trail = buildTrail(page, pageIndex, variant, locale, localeConfig);
        const updatedPage = parsePage(page.path, page.html);
        renderTrail(updatedPage.breadcrumbBlock, trail);
        if (dryRun) {
          appendResult(page.path, 'success', 'preview', trail);
          continue;
        }

        try {
          await writePage({
            ...context,
            path: page.path,
            token: state.token,
            html: serializePage(updatedPage),
          });
          appendResult(page.path, 'success', 'updated');
        } catch (error) {
          appendResult(page.path, 'error', error.message);
        }
      }
    }
  } catch (error) {
    appendResult('Run failed', 'error', error.message);
  } finally {
    for (const button of buttons) {
      button.dataset.running = 'false';
    }
    updateButtonState();
  }
}
/* eslint-enable no-restricted-syntax, no-await-in-loop, no-continue */

$('#current-path').addEventListener('input', updateButtonState);
$('#select-page').addEventListener('click', openPagePicker);
$('#close-page-picker').addEventListener('click', () => $('#page-picker').close());

document.querySelectorAll('input[name="scope"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    $('#folder-path').disabled = radio.value !== 'folder' || !radio.checked;
  });
});

$('#folder-path').addEventListener('input', updateButtonState);
$('#dry-run').addEventListener('click', () => run(true));
$('#update').addEventListener('click', () => run(false));
$('#clear').addEventListener('click', () => resultsList.replaceChildren());
$('#open-documentation').addEventListener('click', () => $('#author-documentation').showModal());
$('#close-documentation').addEventListener('click', () => $('#author-documentation').close());

try {
  const { context, token } = await DA_SDK;
  if (!context || !token) throw new Error('The DA SDK did not provide an authenticated context.');
  const repoValue = String(context.repo || '');
  const [repoOrg, repoName] = repoValue.split('/');
  state.context = {
    org: context.org || context.organization || repoOrg || '',
    repo: repoName || repoValue,
  };
  state.token = token;
  updateContextFields();
  authStatus.hidden = true;
  updateButtonState();
} catch (error) {
  setAuthStatus(`Could not initialize the DA SDK: ${error.message}`, 'error');
}
state.locales = await loadLocales();
