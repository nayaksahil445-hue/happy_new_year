import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import wishHandler, { getBlobAuthOptions } from './api/wish.js';
import songHandler from './api/song.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const DATA_DIR = process.env.WISH_DATA_DIR || path.join(__dirname, 'data', 'wishes');
const SONGS_DIR = path.join(path.dirname(DATA_DIR), 'songs');
const PORT = Number(process.env.PORT) || 3000;
const ID_REGEX = /^[a-zA-Z0-9_-]{6,24}$/;
const MAX_BODY_BYTES = 4 * 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.end(JSON.stringify(data));
}

function sanitizeConfig(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const memories = Array.isArray(raw.memories) ? raw.memories.slice(0, 12) : [];
  const songUrl =
    typeof raw.songUrl === 'string' &&
    (raw.songUrl.startsWith('https://') || raw.songUrl.startsWith('/api/song?id='))
      ? raw.songUrl.slice(0, 500)
      : null;
  const songName = typeof raw.songName === 'string' ? raw.songName.slice(0, 80) : null;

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
    memories: memories.map((m) => ({
      month: typeof m?.month === 'string' ? m.month.slice(0, 8) : '',
      caption: typeof m?.caption === 'string' ? m.caption.slice(0, 40) : '',
      theme: typeof m?.theme === 'string' ? m.theme.slice(0, 20) : 'sunset',
      imageData:
        typeof m?.imageData === 'string' &&
        /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(m.imageData)
          ? m.imageData
          : null,
    })),
    savedAt: new Date().toISOString(),
  };
}

async function handleLocalWish(req, res, urlObj) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (req.method === 'POST') {
    try {
      const chunks = [];
      let total = 0;
      for await (const chunk of req) {
        total += chunk.length;
        if (total > MAX_BODY_BYTES) {
          sendJson(res, 413, { error: 'Photos are too large together.' });
          return;
        }
        chunks.push(chunk);
      }
      const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const clean = sanitizeConfig(parsed);
      if (!clean) {
        sendJson(res, 400, { error: 'Invalid wish payload' });
        return;
      }
      const id = crypto.randomBytes(6).toString('base64url');
      fs.writeFileSync(path.join(DATA_DIR, `${id}.json`), JSON.stringify(clean), 'utf8');
      sendJson(res, 200, { id });
    } catch (err) {
      sendJson(res, 500, { error: err?.message || 'Failed to save wish' });
    }
    return;
  }

  if (req.method === 'GET') {
    const id = urlObj.searchParams.get('id') || '';
    if (!ID_REGEX.test(id)) {
      sendJson(res, 400, { error: 'Invalid wish id' });
      return;
    }
    const filePath = path.join(DATA_DIR, `${id}.json`);
    if (!fs.existsSync(filePath)) {
      sendJson(res, 404, { error: 'Wish not found' });
      return;
    }
    try {
      const data = fs.readFileSync(filePath, 'utf8');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(data);
    } catch {
      sendJson(res, 500, { error: 'Failed to read wish' });
    }
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}

async function handleLocalSong(req, res, urlObj) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  fs.mkdirSync(SONGS_DIR, { recursive: true });
  if (req.method === 'POST') {
    try {
      const name = String(urlObj.searchParams.get('name') || 'song.mp3').slice(0, 80);
      const extMatch = name.toLowerCase().match(/\.(mp3|m4a|aac|ogg|wav|webm)$/);
      const ext = extMatch ? extMatch[0] : '.mp3';
      const chunks = [];
      let total = 0;
      for await (const chunk of req) {
        total += chunk.length;
        if (total > 4.2 * 1024 * 1024) {
          sendJson(res, 413, { error: 'Song is larger than 4 MB.' });
          return;
        }
        chunks.push(chunk);
      }
      const id = `${crypto.randomBytes(6).toString('base64url')}${ext}`;
      fs.writeFileSync(path.join(SONGS_DIR, id), Buffer.concat(chunks));
      sendJson(res, 200, { url: `/api/song?id=${encodeURIComponent(id)}`, name });
    } catch (err) {
      sendJson(res, 500, { error: err?.message || 'Failed to save song' });
    }
    return;
  }
  if (req.method === 'GET') {
    const id = path.basename(urlObj.searchParams.get('id') || '');
    const filePath = path.join(SONGS_DIR, id);
    if (!id || !fs.existsSync(filePath)) {
      sendJson(res, 404, { error: 'Song not found' });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mimeMap = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.aac': 'audio/aac', '.webm': 'audio/webm' };
    res.setHeader('Content-Type', mimeMap[ext] || 'audio/mpeg');
    fs.createReadStream(filePath).pipe(res);
    return;
  }
  sendJson(res, 405, { error: 'Method not allowed' });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (urlObj.pathname === '/api/wish') {
    if (getBlobAuthOptions()) {
      await wishHandler(req, res);
    } else {
      await handleLocalWish(req, res, urlObj);
    }
    return;
  }

  if (urlObj.pathname === '/api/song') {
    if (getBlobAuthOptions()) {
      await songHandler(req, res);
    } else {
      await handleLocalSong(req, res, urlObj);
    }
    return;
  }

  // Serve static files from dist/
  let relPath = decodeURIComponent(urlObj.pathname);
  if (relPath === '/') relPath = '/index.html';
  const safePath = path.normalize(path.join(DIST_DIR, relPath));

  if (!safePath.startsWith(DIST_DIR)) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  let targetFile = safePath;
  if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
    targetFile = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(targetFile)) {
    res.statusCode = 404;
    res.end('Build not found. Run npm run build first.');
    return;
  }

  const ext = path.extname(targetFile).toLowerCase();
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  fs.createReadStream(targetFile).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`New Year 3D server running on http://0.0.0.0:${PORT}`);
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.log(`Using local wish storage at ${DATA_DIR}`);
  }
});
