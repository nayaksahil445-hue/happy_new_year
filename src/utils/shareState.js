import { DEFAULT_CONFIG, MONTHS } from '../config/defaults';

const STORAGE_KEY = 'newyear_island_config_v1';

function getWishApiUrl() {
  const custom = import.meta.env?.VITE_WISH_API_URL;
  return typeof custom === 'string' && custom.trim() ? custom.trim().replace(/\/+$/, '') : '/api/wish';
}

function getSongApiUrl() {
  const wishUrl = getWishApiUrl();
  if (wishUrl.endsWith('/api/wish')) {
    return `${wishUrl.slice(0, -9)}/api/song`;
  }
  return '/api/song';
}

export async function uploadSongFile(file) {
  if (file.size > 4.2 * 1024 * 1024) {
    throw new Error('Song 4 MB se chhota rakho (e.g. 1–3 min MP3 clip).');
  }
  const url = `${getSongApiUrl()}?name=${encodeURIComponent(file.name)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'audio/mpeg' },
    body: file,
  });
  let data = null;
  try {
    data = await resp.json();
  } catch {
    data = null;
  }
  if (!resp.ok) {
    throw new Error(data?.error || 'Could not upload song');
  }
  return data; // { url, name }
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Utf8(b64) {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function normalizeConfig(raw) {
  const merged = {
    ...DEFAULT_CONFIG,
    ...(raw && typeof raw === 'object' ? raw : {}),
  };

  merged.songUrl =
    typeof raw?.songUrl === 'string' &&
    (raw.songUrl.startsWith('https://') || raw.songUrl.startsWith('/api/song?id='))
      ? raw.songUrl
      : null;
  merged.songName = typeof raw?.songName === 'string' ? raw.songName : null;

  const incomingMemories = Array.isArray(raw?.memories) ? raw.memories : [];
  merged.memories = MONTHS.map((month, idx) => {
    const def = DEFAULT_CONFIG.memories[idx];
    const inc = incomingMemories[idx] || {};
    return {
      month,
      caption: typeof inc.caption === 'string' ? inc.caption : def.caption,
      theme: def.theme,
      imageData: typeof inc.imageData === 'string' ? inc.imageData : null,
    };
  });

  return merged;
}

export function getWishIdFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    return id && /^[a-zA-Z0-9_-]{6,24}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export async function saveCloudWish(config) {
  const apiUrl = getWishApiUrl();
  const resp = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });

  let data = null;
  try {
    data = await resp.json();
  } catch {
    data = null;
  }

  if (!resp.ok) {
    const err = new Error(data?.error || 'Could not save shareable wish link');
    err.code = data?.code || (resp.status === 404 ? 'STORAGE_NOT_CONFIGURED' : 'UPLOAD_FAILED');
    throw err;
  }

  const base = `${window.location.origin}${window.location.pathname}`;
  const shareUrl = `${base}?id=${encodeURIComponent(data.id)}`;
  return { id: data.id, url: shareUrl };
}

export async function loadCloudWish(id) {
  const apiUrl = getWishApiUrl();
  const resp = await fetch(`${apiUrl}?id=${encodeURIComponent(id)}`);
  if (!resp.ok) {
    throw new Error('Wish link not found or expired');
  }
  const data = await resp.json();
  return normalizeConfig(data);
}

export function loadInitialConfig() {
  let local = null;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) local = JSON.parse(saved);
  } catch {
    local = null;
  }

  let fromHash = null;
  try {
    const hash = window.location.hash || '';
    if (hash.startsWith('#wish=')) {
      const encoded = hash.slice(6);
      const parsed = JSON.parse(fromBase64Utf8(encoded));
      if (parsed && typeof parsed === 'object') {
        fromHash = {
          partner1: parsed.p1 ?? DEFAULT_CONFIG.partner1,
          partner2: parsed.p2 ?? DEFAULT_CONFIG.partner2,
          year: parsed.y ?? DEFAULT_CONFIG.year,
          subtitle: parsed.sub ?? DEFAULT_CONFIG.subtitle,
          popupSender: parsed.ps ?? parsed.p1 ?? DEFAULT_CONFIG.popupSender,
          popupMessage: parsed.pm ?? DEFAULT_CONFIG.popupMessage,
          loveNote: parsed.ln ?? DEFAULT_CONFIG.loveNote,
          boyShirtColor: parsed.bs ?? DEFAULT_CONFIG.boyShirtColor,
          girlDressColor: parsed.gd ?? DEFAULT_CONFIG.girlDressColor,
          showCat: typeof parsed.cat === 'boolean' ? parsed.cat : true,
          memories: MONTHS.map((month, idx) => ({
            month,
            caption: Array.isArray(parsed.cap) && typeof parsed.cap[idx] === 'string'
              ? parsed.cap[idx]
              : DEFAULT_CONFIG.memories[idx].caption,
            imageData: local?.memories?.[idx]?.imageData ?? null,
          })),
        };
      }
    }
  } catch {
    fromHash = null;
  }

  return normalizeConfig(fromHash || local || DEFAULT_CONFIG);
}

export function saveConfig(config) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    return { ok: true };
  } catch {
    // Retry without images if storage quota exceeded
    try {
      const slim = {
        ...config,
        memories: config.memories.map((m) => ({ ...m, imageData: null })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
      return { ok: false, reason: 'quota' };
    } catch {
      return { ok: false, reason: 'error' };
    }
  }
}

export function clearSavedConfig() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    if (window.location.hash.startsWith('#wish=') || window.location.search.includes('id=')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  } catch {
    // ignore
  }
}

export function buildShareUrl(config) {
  const payload = {
    p1: config.partner1,
    p2: config.partner2,
    y: config.year,
    sub: config.subtitle,
    ps: config.popupSender,
    pm: config.popupMessage,
    ln: config.loveNote,
    bs: config.boyShirtColor,
    gd: config.girlDressColor,
    cat: config.showCat,
    cap: config.memories.map((m) => m.caption),
  };
  const encoded = toBase64Utf8(JSON.stringify(payload));
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#wish=${encoded}`;
}

export function resizeImageFile(file, maxSize = 480, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        // Crop to square-ish center for clean Polaroids
        const srcW = img.width;
        const srcH = img.height;
        const side = Math.min(srcW, srcH);
        const sx = (srcW - side) / 2;
        const sy = (srcH - side) / 2;
        const target = Math.min(maxSize, side);
        canvas.width = target;
        canvas.height = target;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, sx, sy, side, side, 0, 0, target, target);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function exportMemoryPack(config) {
  const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = `${config.partner1}-${config.partner2}-${config.year}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  a.href = url;
  a.download = `newyear-island-${slug}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importMemoryPack(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        resolve(normalizeConfig(parsed));
      } catch {
        reject(new Error('Invalid memory pack file'));
      }
    };
    reader.readAsText(file);
  });
}
