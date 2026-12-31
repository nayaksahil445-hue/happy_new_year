import crypto from 'node:crypto';
import { get, list, put } from '@vercel/blob';

const ID_REGEX = /^[a-zA-Z0-9_-]{6,24}$/;
const MAX_BODY_BYTES = 4 * 1024 * 1024; // 4 MB limit (comfortably fits 12 compressed photos)

export function getBlobAuthOptions() {
  // 1. Exact standard token
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    return { token: process.env.BLOB_READ_WRITE_TOKEN };
  }

  // 2. Custom-prefixed read-write token (e.g. BLOB_READ_WRITE_TOKEN_READ_WRITE_TOKEN)
  for (const [key, val] of Object.entries(process.env)) {
    if (key.endsWith('_READ_WRITE_TOKEN') && val) {
      return { token: val };
    }
  }

  // 3. New Vercel Blob OIDC / storeId connection (e.g. BLOB_READ_WRITE_TOKEN_STORE_ID or BLOB_STORE_ID)
  const storeId =
    process.env.BLOB_READ_WRITE_TOKEN_STORE_ID ||
    process.env.BLOB_STORE_ID ||
    Object.entries(process.env).find(([k, v]) => k.endsWith('_STORE_ID') && v)?.[1];

  if (storeId) {
    return { storeId };
  }

  return null;
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function sanitizeConfig(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const memories = Array.isArray(raw.memories) ? raw.memories.slice(0, 12) : [];
  const cleanMemories = memories.map((m) => ({
    month: typeof m?.month === 'string' ? m.month.slice(0, 8) : '',
    caption: typeof m?.caption === 'string' ? m.caption.slice(0, 40) : '',
    theme: typeof m?.theme === 'string' ? m.theme.slice(0, 20) : 'sunset',
    imageData:
      typeof m?.imageData === 'string' &&
      /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(m.imageData)
        ? m.imageData
        : null,
  }));

  const songUrl =
    typeof raw.songUrl === 'string' &&
    (raw.songUrl.startsWith('https://') || raw.songUrl.startsWith('/api/song?id='))
      ? raw.songUrl.slice(0, 500)
      : null;
  const songName =
    typeof raw.songName === 'string' ? raw.songName.slice(0, 80) : null;

  return {
    partner1: typeof raw.partner1 === 'string' ? raw.partner1.slice(0, 24) : 'Meera',
    partner2: typeof raw.partner2 === 'string' ? raw.partner2.slice(0, 24) : 'Aarav',
    year: typeof raw.year === 'string' ? raw.year.slice(0, 10) : '2027',
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle.slice(0, 100) : '',
    popupSender: typeof raw.popupSender === 'string' ? raw.popupSender.slice(0, 24) : '',
    popupMessage: typeof raw.popupMessage === 'string' ? raw.popupMessage.slice(0, 80) : '',
    loveNote: typeof raw.loveNote === 'string' ? raw.loveNote.slice(0, 1500) : '',
    boyShirtColor: typeof raw.boyShirtColor === 'string' ? raw.boyShirtColor.slice(0, 20) : '#6ea8e5',
    girlDressColor: typeof raw.girlDressColor === 'string' ? raw.girlDressColor.slice(0, 20) : '#ff7fa5',
    showCat: typeof raw.showCat === 'boolean' ? raw.showCat : true,
    defaultScene: raw.defaultScene === 'night' ? 'night' : 'sunset',
    songUrl,
    songName,
    memories: cleanMemories,
    savedAt: new Date().toISOString(),
  };
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      throw Object.assign(new Error('Payload too large'), { statusCode: 413 });
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return JSON.parse(text);
}

export default async function handler(req, res) {
  setCors(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const blobAuth = getBlobAuthOptions();
  if (!blobAuth) {
    sendJson(res, 503, {
      error: 'Cloud photo storage is not configured yet. Enable Vercel Blob in Storage settings to share links with photos.',
      code: 'STORAGE_NOT_CONFIGURED',
    });
    return;
  }

  const access = process.env.BLOB_ACCESS === 'private' ? 'private' : 'public';

  if (req.method === 'POST') {
    try {
      const payload = await readBody(req);
      const clean = sanitizeConfig(payload);
      if (!clean) {
        sendJson(res, 400, { error: 'Invalid wish payload' });
        return;
      }

      const id = crypto.randomBytes(6).toString('base64url'); // 8-char URL-safe ID
      const pathname = `wishes/${id}.json`;
      await put(pathname, JSON.stringify(clean), {
        access,
        addRandomSuffix: false,
        contentType: 'application/json',
        allowOverwrite: false,
        ...blobAuth,
      });

      sendJson(res, 200, { id });
    } catch (err) {
      const status = err?.statusCode || 500;
      sendJson(res, status, {
        error: status === 413
          ? 'Photos are too large together. Try slightly fewer or smaller photos.'
          : err?.message || 'Failed to save wish',
      });
    }
    return;
  }

  if (req.method === 'GET') {
    try {
      const urlObj = new URL(req.url, 'http://localhost');
      const id = urlObj.searchParams.get('id') || '';
      if (!ID_REGEX.test(id)) {
        sendJson(res, 400, { error: 'Invalid wish id' });
        return;
      }

      const pathname = `wishes/${id}.json`;

      if (access === 'private') {
        const result = await get(pathname, { access: 'private', ...blobAuth });
        if (!result || result.statusCode !== 200) {
          sendJson(res, 404, { error: 'Wish not found' });
          return;
        }
        const text = await new Response(result.stream).text();
        sendJson(res, 200, JSON.parse(text));
        return;
      }

      const { blobs } = await list({ prefix: pathname, limit: 1, ...blobAuth });
      const blob = blobs.find((b) => b.pathname === pathname);
      if (!blob) {
        sendJson(res, 404, { error: 'Wish not found' });
        return;
      }
      const resp = await fetch(blob.url);
      if (!resp.ok) {
        sendJson(res, 404, { error: 'Wish not found' });
        return;
      }
      const data = await resp.json();
      sendJson(res, 200, data);
    } catch (err) {
      sendJson(res, 500, { error: err?.message || 'Failed to load wish' });
    }
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}
