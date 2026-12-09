const ADMIN_API = 'https://admin.da.live';
const CONTENT_API = 'https://content.da.live';

function encodePath(path) {
  return String(path).split('/').filter(Boolean).map(encodeURIComponent)
    .join('/');
}

function apiPath(org, repo, path) {
  const suffix = encodePath(path);
  return `/${encodeURIComponent(org)}/${encodeURIComponent(repo)}${suffix ? `/${suffix}` : '/'}`;
}

function headers(token, extra = {}) {
  return { Authorization: `Bearer ${token}`, ...extra };
}

async function requestJson(url, token) {
  const response = await fetch(url, { headers: headers(token, { Accept: 'application/json' }) });
  if (!response.ok) throw new Error(`DA list request failed (${response.status}) at ${url}`);
  return response.json();
}

function entriesFrom(payload) {
  if (Array.isArray(payload)) return payload;
  const key = ['children', 'items', 'entries', 'files'].find((name) => Array.isArray(payload?.[name]));
  return key ? payload[key] : [];
}

// DA lists files with an extension (ext or in the name); entries without one are folders.
function isExtensionless(entry) {
  if (entry.ext) return false;
  const type = String(entry.type || '').toLowerCase();
  if (type && !['directory', 'dir', 'folder'].includes(type)) return false;
  return !/\.[a-z0-9]+$/i.test(String(entry.name || entry.path || ''));
}

function entryIsDirectory(entry) {
  return entry.isDirectory === true
    || ['directory', 'dir', 'folder'].includes(String(entry.type || '').toLowerCase())
    || Array.isArray(entry.children)
    || isExtensionless(entry);
}

function normalizePagePath(path) {
  return `/${String(path).split('/').filter(Boolean).join('/')}`;
}

function entryPath(entry, parentPath, org, repo) {
  let candidate = String(entry.path || entry.url || entry.name || '');
  if (/^https?:\/\//i.test(candidate)) candidate = new URL(candidate).pathname;
  candidate = candidate.replace(/^\/+/, '');
  const repoPrefix = `${org}/${repo}`.toLowerCase();
  const lowered = candidate.toLowerCase();
  if (lowered === repoPrefix) candidate = '';
  else if (lowered.startsWith(`${repoPrefix}/`)) candidate = candidate.slice(repoPrefix.length + 1);

  if (!candidate || candidate === String(entry.name || '')) {
    candidate = [parentPath, entry.name].filter(Boolean).join('/');
  } else if (parentPath && !candidate.startsWith(`${parentPath}/`) && candidate !== parentPath) {
    candidate = [parentPath, candidate].filter(Boolean).join('/');
  }

  candidate = candidate.replace(/\.html?$/i, '').replace(/^\/+|\/+$/g, '');
  return normalizePagePath(candidate);
}

export async function listRepositoryContent({
  org, repo, token, rootPath = '/',
}) {
  const pages = new Map();
  const folders = new Set();
  const visited = new Set();
  /* eslint-disable no-restricted-syntax, no-await-in-loop */
  const listDirectory = async (directory) => {
    const normalized = normalizePagePath(directory);
    if (visited.has(normalized)) return;
    visited.add(normalized);

    const response = await requestJson(`${ADMIN_API}/list${apiPath(org, repo, normalized)}`, token);
    for (const entry of entriesFrom(response)) {
      const path = entryPath(entry, normalized === '/' ? '' : normalized.slice(1), org, repo);
      if (entryIsDirectory(entry)) {
        if (path !== '/') folders.add(path);
        await listDirectory(path);
      } else {
        const extension = String(entry.ext || '').replace(/^\./, '').toLowerCase();
        const isHtml = ['html', 'htm'].includes(extension)
          || /\.html?$/i.test(String(entry.name || entry.path || ''));
        if (isHtml && path !== '/') pages.set(path, { path });
      }
    }
  };
  /* eslint-enable no-restricted-syntax, no-await-in-loop */

  await listDirectory(rootPath);
  return {
    pages: [...pages.values()].sort((a, b) => a.path.localeCompare(b.path)),
    folders: [...folders].sort((a, b) => a.localeCompare(b)),
  };
}

export async function listPages(options) {
  const { pages } = await listRepositoryContent(options);
  return pages;
}

export async function readPage({
  org, repo, path, token,
}) {
  const url = `${CONTENT_API}${apiPath(org, repo, path)}.html`;
  const response = await fetch(url, { headers: headers(token, { Accept: 'text/html' }) });
  if (!response.ok) throw new Error(`DA content request failed (${response.status}) for ${path}`);
  return response.text();
}

export async function writePage({
  org, repo, path, token, html,
}) {
  const url = `${ADMIN_API}/source${apiPath(org, repo, path)}.html`;
  const body = new FormData();
  body.append('data', new Blob([html], { type: 'text/html' }));
  const response = await fetch(url, { method: 'POST', headers: headers(token), body });
  if (!response.ok) throw new Error(`DA content update failed (${response.status}) for ${path}`);
}
