/*
 * Learning materials: shared validation, sanitisation, and URL helpers.
 *
 * The published index lives at public/materials.json and is copied to the
 * site root at build time. PDFs live under public/materials/ and are served as
 * static files. YouTube videos are linked externally. Everything here is
 * client-side and contains no GitHub credentials.
 */

export const MATERIAL_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const MATERIAL_TYPES = ['pdf', 'video'];
export const MAX_PDF_BYTES = 25 * 1024 * 1024;
export const MAX_TITLE_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 500;
export const MATERIALS_INDEX_PATH = 'materials.json';
export const MATERIALS_PDF_DIRECTORY = 'materials';

const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const PDF_URL_PATTERN = /^materials\/[A-Za-z0-9][A-Za-z0-9._-]*\.pdf$/;

function getBaseUrl() {
  const base = typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.BASE_URL
    : '/';
  const safe = typeof base === 'string' && base ? base : '/';
  return safe.endsWith('/') ? safe : `${safe}/`;
}

export function resolvePublicAssetUrl(path) {
  const clean = String(path ?? '').replace(/^\/+/, '');
  return `${getBaseUrl()}${clean}`;
}

export function resolveMaterialHref(material) {
  if (!material || typeof material !== 'object') return '';
  if (material.type === 'video') return String(material.url ?? '');
  return resolvePublicAssetUrl(material.url);
}

export function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function sanitizePlainText(value, maxLength = MAX_DESCRIPTION_LENGTH) {
  const text = String(value ?? '')
    .replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return '';
  return text.slice(0, maxLength).trim();
}

export function sanitizeFileName(name) {
  const raw = String(name ?? '')
    .split(/[\\/]/)
    .pop() ?? '';
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>:"|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  if (!cleaned) return 'document.pdf';
  const base = cleaned.replace(/\.pdf$/i, '').trim();
  return `${base || 'document'}.pdf`;
}

export function parseYouTubeId(value) {
  const input = String(value ?? '').trim();
  if (!input || input.length > 500) return null;
  let url;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  let id = null;
  if (host === 'youtu.be') {
    id = url.pathname.split('/').filter(Boolean)[0] ?? null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const segments = url.pathname.split('/').filter(Boolean);
    if (segments[0] === 'watch') id = url.searchParams.get('v');
    else if (['shorts', 'embed', 'live'].includes(segments[0])) id = segments[1] ?? null;
  }
  if (!id || !YOUTUBE_ID_PATTERN.test(id)) return null;
  return id;
}

export function normalizeYouTubeUrl(value) {
  const id = parseYouTubeId(value);
  return id ? `https://www.youtube.com/watch?v=${id}` : null;
}

export function validatePdfFile(file) {
  if (!file || typeof file !== 'object') {
    return { ok: false, error: 'Choose a PDF file to upload.' };
  }
  const name = String(file.name ?? '');
  if (!name.toLowerCase().endsWith('.pdf')) {
    return { ok: false, error: 'Only PDF files are accepted.' };
  }
  if (file.type && file.type !== 'application/pdf' && file.type !== 'application/x-pdf') {
    return { ok: false, error: 'Only PDF files are accepted.' };
  }
  if (typeof file.size !== 'number' || !Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: 'The selected PDF is empty or unreadable.' };
  }
  if (file.size > MAX_PDF_BYTES) {
    return { ok: false, error: 'PDFs must be 25 MB or smaller.' };
  }
  return { ok: true };
}

function readFileBuffer(file) {
  if (typeof file.arrayBuffer === 'function') return file.arrayBuffer();
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('This browser cannot read the selected file.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('The selected file could not be read.'));
    reader.readAsArrayBuffer(file);
  });
}

export function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x2000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

export async function readPdfFile(file) {
  const validation = validatePdfFile(file);
  if (!validation.ok) throw new Error(validation.error);
  const buffer = await readFileBuffer(file);
  const headerBytes = new Uint8Array(buffer, 0, Math.min(5, buffer.byteLength));
  const header = String.fromCharCode(...headerBytes);
  if (header !== '%PDF-') {
    throw new Error('This file is not a valid PDF.');
  }
  return {
    base64: arrayBufferToBase64(buffer),
    size: buffer.byteLength,
  };
}

export function createMaterialId(type, now = Date.now(), random = Math.random) {
  const prefix = type === 'video' ? 'video' : 'pdf';
  const stamp = Number(now).toString(36);
  const suffix = Math.floor(random() * 0xffffffff).toString(36).padStart(4, '0');
  return `${prefix}-${stamp}-${suffix}`;
}

export function buildPdfPublicUrl(id) {
  return `${MATERIALS_PDF_DIRECTORY}/${id}.pdf`;
}

function normalizeTimestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function normalizeMaterial(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id ?? '').trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/.test(id)) return null;
  const type = MATERIAL_TYPES.includes(raw.type) ? raw.type : null;
  if (!type) return null;
  const level = MATERIAL_LEVELS.includes(raw.level) ? raw.level : null;
  if (!level) return null;
  const title = sanitizePlainText(raw.title, MAX_TITLE_LENGTH);
  if (!title) return null;
  const description = sanitizePlainText(raw.description, MAX_DESCRIPTION_LENGTH);
  if (!description) return null;

  let url = null;
  if (type === 'video') {
    url = normalizeYouTubeUrl(raw.url);
  } else {
    const candidate = String(raw.url ?? '').trim();
    url = PDF_URL_PATTERN.test(candidate) ? candidate : null;
  }
  if (!url) return null;

  const item = {
    id,
    type,
    level,
    title,
    description,
    url,
  };
  if (type === 'pdf') {
    const fileName = sanitizeFileName(raw.fileName ?? `${id}.pdf`);
    item.fileName = fileName;
    if (typeof raw.size === 'number' && Number.isFinite(raw.size) && raw.size > 0 && raw.size <= MAX_PDF_BYTES) {
      item.size = Math.round(raw.size);
    }
  }
  const addedAt = normalizeTimestamp(raw.addedAt);
  const updatedAt = normalizeTimestamp(raw.updatedAt);
  if (addedAt) item.addedAt = addedAt;
  if (updatedAt) item.updatedAt = updatedAt;
  return item;
}

export function normalizeMaterialsIndex(data) {
  if (!data || typeof data !== 'object') return { version: 1, updatedAt: null, items: [] };
  const rawItems = Array.isArray(data) ? data : data.items;
  const seen = new Set();
  const items = [];
  if (Array.isArray(rawItems)) {
    for (const raw of rawItems) {
      const item = normalizeMaterial(raw);
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      items.push(item);
    }
  }
  return {
    version: 1,
    updatedAt: normalizeTimestamp(data.updatedAt),
    items,
  };
}

export function buildPublicMaterialsIndex(items, updatedAt = new Date().toISOString()) {
  const normalized = [];
  const seen = new Set();
  if (Array.isArray(items)) {
    for (const raw of items) {
      const item = normalizeMaterial(raw);
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      normalized.push(item);
    }
  }
  return {
    version: 1,
    updatedAt: normalizeTimestamp(updatedAt) ?? new Date().toISOString(),
    items: normalized,
  };
}

export async function loadMaterialsIndex(fetchImpl = fetch) {
  let response;
  try {
    response = await fetchImpl(resolvePublicAssetUrl(MATERIALS_INDEX_PATH), {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('Learning materials could not be loaded. Check your connection and try again.');
  }
  if (!response || !response.ok) {
    throw new Error('Learning materials could not be loaded. Please try again.');
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The learning materials index is not readable.');
  }
  return normalizeMaterialsIndex(data);
}

export function validateMaterialDraft(draft, { existing = null, publishedItems = [] } = {}) {
  const type = existing?.type ?? draft.type;
  if (!MATERIAL_TYPES.includes(type)) {
    return { ok: false, error: 'Choose PDF or YouTube video.' };
  }
  const title = sanitizePlainText(draft.title, MAX_TITLE_LENGTH);
  if (!title) return { ok: false, error: 'Enter a title.' };
  const description = sanitizePlainText(draft.description, MAX_DESCRIPTION_LENGTH);
  if (!description) return { ok: false, error: 'Enter a short description.' };
  if (!MATERIAL_LEVELS.includes(draft.level)) {
    return { ok: false, error: 'Choose a CEFR level from A1 to C2.' };
  }

  if (type === 'video') {
    const url = normalizeYouTubeUrl(draft.url);
    if (!url) {
      return { ok: false, error: 'Enter a valid YouTube URL (youtube.com/watch?v=... or youtu.be/...).' };
    }
    return { ok: true, value: { type, title, description, level: draft.level, url } };
  }

  if (draft.file) {
    const fileCheck = validatePdfFile(draft.file);
    if (!fileCheck.ok) return fileCheck;
  } else if (!existing || existing.type !== 'pdf') {
    return { ok: false, error: 'Choose a PDF file to upload.' };
  }

  const id = existing?.id ?? draft.id ?? null;
  if (id && publishedItems.some((item) => item.id === id && item.type !== 'pdf')) {
    return { ok: false, error: 'An item with this identifier already exists.' };
  }
  return {
    ok: true,
    value: {
      type,
      title,
      description,
      level: draft.level,
      url: existing?.url ?? draft.url ?? '',
    },
  };
}

export function validateIndexBeforePublish(items) {
  if (!Array.isArray(items)) return { ok: false, error: 'The materials list is not valid.' };
  const seen = new Set();
  for (const item of items) {
    const normalized = normalizeMaterial(item);
    if (!normalized) return { ok: false, error: 'One of the materials has invalid details. Edit it and try again.' };
    if (seen.has(normalized.id)) return { ok: false, error: 'Two materials share the same identifier.' };
    seen.add(normalized.id);
  }
  return { ok: true };
}
