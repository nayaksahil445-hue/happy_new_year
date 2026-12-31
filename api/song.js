import crypto from 'node:crypto';
import { put } from '@vercel/blob';
import { getBlobAuthOptions } from './wish.js';

const MAX_SONG_BYTES = 4.2 * 1024 * 1024; // Keep cleanly under Vercel 4.5 MB body limit

const ALLOWED_AUDIO_TYPES = new Map([
  ['audio/mpeg', '.mp3'],
  ['audio/mp3', '.mp3'],
  ['audio/mp4', '.m4a'],
  ['audio/x-m4a', '.m4a'],
  ['audio/m4a', '.m4a'],
  ['audio/aac', '.aac'],
  ['audio/ogg', '.ogg'],
  ['audio/wav', '.wav'],
  ['audio/x-wav', '.wav'],
  ['audio/webm', '.webm'],
]);

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function sanitizeFileName(rawName) {
  const clean = String(rawName || 'song.mp3')
    .replace(/[^a-zA-Z0-9._ -]+/g, '')
    .trim();
  return clean.slice(0, 80) || 'song.mp3';
}

function inferExtension(name, contentType) {
  const fromType = ALLOWED_AUDIO_TYPES.get(contentType);
  if (fromType) return fromType;
  const lower = name.toLowerCase();
  for (const ext of ['.mp3', '.m4a', '.aac', '.ogg', '.wav', '.webm']) {
    if (lower.endsWith(ext)) return ext;
  }
  return '.mp3';
}

async function readBinaryBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (req.body instanceof Uint8Array) return Buffer.from(req.body);
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_SONG_BYTES) {
      throw Object.assign(
        new Error('Song is larger than 4 MB. Please use a shorter MP3 clip (under 4 MB).'),
        { statusCode: 413 }
      );
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  setCors(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const blobAuth = getBlobAuthOptions();
  if (!blobAuth) {
    sendJson(res, 503, {
      error: 'Cloud storage is not configured yet.',
      code: 'STORAGE_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const name = sanitizeFileName(urlObj.searchParams.get('name') || 'song.mp3');
    const rawType = String(req.headers['content-type'] || 'audio/mpeg')
      .split(';')[0]
      .trim()
      .toLowerCase();

    if (!ALLOWED_AUDIO_TYPES.has(rawType) && !/\.(mp3|m4a|aac|ogg|wav|webm)$/i.test(name)) {
      sendJson(res, 400, { error: 'Please upload an MP3, M4A, WAV, or OGG audio file.' });
      return;
    }

    const buffer = await readBinaryBody(req);
    if (!buffer.length) {
      sendJson(res, 400, { error: 'Empty audio file.' });
      return;
    }

    const ext = inferExtension(name, rawType);
    const id = crypto.randomBytes(6).toString('base64url');
    const pathname = `songs/${id}${ext}`;
    const contentType = ALLOWED_AUDIO_TYPES.has(rawType) ? rawType : 'audio/mpeg';

    const blob = await put(pathname, buffer, {
      access: 'public',
      addRandomSuffix: false,
      contentType,
      allowOverwrite: false,
      ...blobAuth,
    });

    sendJson(res, 200, { url: blob.url, name });
  } catch (err) {
    const status = err?.statusCode || 500;
    sendJson(res, status, {
      error: err?.message || 'Failed to upload song',
    });
  }
}
