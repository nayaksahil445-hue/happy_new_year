import * as THREE from 'three';

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

// Soft glowing radial sprite for stars, embers, fairy lights, fireworks, heart drawing
export function createGlowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,220,160,0.6)', outer = 'rgba(255,180,100,0)') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.32, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// High-resolution Roman-numeral clock face floor for the floating island
export function createIslandFloorTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Warm dreamy sandstone radial base
  const baseGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5);
  baseGrad.addColorStop(0, '#f3dcc4');
  baseGrad.addColorStop(0.45, '#e8cbb8');
  baseGrad.addColorStop(0.74, '#d9b8ae');
  baseGrad.addColorStop(0.88, '#c9a3a4');
  baseGrad.addColorStop(1, '#9d798b');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric stone ring bands
  const rings = [
    { r: 486, w: 12, color: '#f3d293' },
    { r: 468, w: 3, color: 'rgba(130, 88, 92, 0.45)' },
    { r: 365, w: 6, color: '#e9c37a' },
    { r: 355, w: 2, color: 'rgba(110, 74, 82, 0.45)' },
    { r: 235, w: 4, color: '#e2ba74' },
    { r: 165, w: 3, color: 'rgba(120, 80, 90, 0.35)' },
  ];
  rings.forEach((ring) => {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.w;
    ctx.stroke();
  });

  // Outer dial band (darker mauve-slate contrast like in the video)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 466, 0, Math.PI * 2);
  ctx.arc(cx, cy, 366, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(116, 92, 134, 0.28)';
  ctx.fill();
  ctx.restore();

  // Radial paving lines & tick marks
  for (let i = 0; i < 60; i += 1) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (isHour ? 165 : 352), cy + Math.sin(a) * (isHour ? 165 : 352));
    ctx.lineTo(cx + Math.cos(a) * 368, cy + Math.sin(a) * 368);
    ctx.strokeStyle = isHour ? 'rgba(245, 214, 152, 0.78)' : 'rgba(130, 92, 100, 0.28)';
    ctx.lineWidth = isHour ? 3.5 : 2;
    ctx.stroke();
  }

  // Soft cobblestone flecks
  for (let i = 0; i < 650; i += 1) {
    const rad = 110 + Math.random() * 380;
    const ang = Math.random() * Math.PI * 2;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,244,230,0.08)' : 'rgba(90,60,72,0.06)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, 2 + Math.random() * 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Big Roman numerals (oriented radially reading outward)
  ctx.fillStyle = '#fff3db';
  ctx.strokeStyle = '#6c4d5b';
  ctx.lineWidth = 4;
  ctx.font = 'bold 54px "Playfair Display", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const r = 418;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.rotate(a + Math.PI / 2);
    ctx.strokeText(ROMAN[i], 0, 0);
    ctx.fillText(ROMAN[i], 0, 0);
    ctx.restore();
  }

  // Decorative inner compass star
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 12; i += 1) {
    ctx.save();
    ctx.rotate((i / 12) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(0, -162);
    ctx.lineTo(14, -120);
    ctx.lineTo(-14, -120);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? 'rgba(245, 206, 130, 0.7)' : 'rgba(182, 132, 128, 0.55)';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Warm sandstone brick texture for the clock tower
export function createBrickTexture() {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#9c715e';
  ctx.fillRect(0, 0, w, h);

  const rows = 12;
  const cols = 6;
  const bh = h / rows;
  const bw = w / cols;
  const palette = ['#c99679', '#be8a6f', '#d2a183', '#b37e66', '#c48f74', '#d8ab8e'];

  for (let r = 0; r < rows; r += 1) {
    const offset = r % 2 === 0 ? 0 : bw / 2;
    for (let c = -1; c <= cols; c += 1) {
      const x = c * bw + offset;
      const y = r * bh;
      ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
      ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
      // subtle top highlight
      ctx.fillStyle = 'rgba(255, 232, 206, 0.14)';
      ctx.fillRect(x + 3, y + 3, bw - 6, 5);
      // subtle bottom shadow
      ctx.fillStyle = 'rgba(78, 46, 38, 0.16)';
      ctx.fillRect(x + 3, y + bh - 8, bw - 6, 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.2, 2.2);
  return tex;
}

// Illuminated warm cream clock face
export function createClockFaceTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Outer brass ring
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fillStyle = '#c99848';
  ctx.fill();

  // Warm illuminated parchment dial
  const g = ctx.createRadialGradient(cx, cy, 20, cx, cy, 224);
  g.addColorStop(0, '#fff9e8');
  g.addColorStop(0.75, '#ffefc8');
  g.addColorStop(1, '#f3d49b');
  ctx.beginPath();
  ctx.arc(cx, cy, 226, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();

  // Inner filigree circle
  ctx.beginPath();
  ctx.arc(cx, cy, 146, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(130, 88, 40, 0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Minute ticks
  for (let i = 0; i < 60; i += 1) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isH = i % 5 === 0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (isH ? 196 : 208), cy + Math.sin(a) * (isH ? 196 : 208));
    ctx.lineTo(cx + Math.cos(a) * 218, cy + Math.sin(a) * 218);
    ctx.strokeStyle = '#3b2416';
    ctx.lineWidth = isH ? 6 : 2.5;
    ctx.stroke();
  }

  // Roman numerals
  ctx.fillStyle = '#2d1a0f';
  ctx.font = 'bold 34px "Playfair Display", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(ROMAN[i], cx + Math.cos(a) * 168, cy + Math.sin(a) * 168);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Wooden month plaque (`JAN`, `FEB`, ... `DEC`)
export function createMonthPlaqueTexture(month) {
  const w = 256;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Rich wood gradient
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#c89253');
  g.addColorStop(0.5, '#a87039');
  g.addColorStop(1, '#7c4e24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Inner brass border
  ctx.strokeStyle = '#f2d085';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Wood grain lines
  ctx.strokeStyle = 'rgba(60, 32, 12, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i += 1) {
    const y = 14 + i * 11;
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.bezierCurveTo(90, y + (i % 2 ? 4 : -4), 170, y + (i % 2 ? -3 : 3), w - 10, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#fff5d8';
  ctx.font = 'bold 48px "Playfair Display", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(40, 20, 5, 0.55)';
  ctx.shadowBlur = 4;
  ctx.fillText(month, w / 2, h / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Draw charming illustrated romantic couple silhouette scenes for default Polaroids
function drawDefaultIllustration(ctx, x, y, w, h, theme) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const palettes = {
    snow: ['#6ca0dc', '#b8d7f5', '#f3f7fc'],
    valentine: ['#ff5c8a', '#ff99b8', '#ffe3ec'],
    ocean: ['#315f9a', '#e88b76', '#f9c79b'],
    cafe: ['#5a3826', '#9d6b4b', '#e7c39d'],
    roadtrip: ['#3e4e88', '#d9727a', '#f7be86'],
    rain: ['#2c3e5e', '#4d6f96', '#91aec8'],
    mountain: ['#3c3568', '#c66d8e', '#ffd4a0'],
    cinema: ['#1e1b3a', '#4c3266', '#9d4edd'],
    stars: ['#101638', '#2a346e', '#6f7db8'],
    lanterns: ['#29183e', '#6d2d5b', '#e68c55'],
    sunset: ['#614385', '#cc6b8e', '#ffcb8e'],
    winter: ['#22385c', '#577aa4', '#d8e7f5'],
  };
  const pal = palettes[theme] || palettes.sunset;

  const sky = ctx.createLinearGradient(x, y, x, y + h);
  sky.addColorStop(0, pal[0]);
  sky.addColorStop(0.58, pal[1]);
  sky.addColorStop(1, pal[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  // Sun / moon / lights
  if (theme === 'stars' || theme === 'winter' || theme === 'lanterns') {
    for (let i = 0; i < 28; i += 1) {
      ctx.fillStyle = 'rgba(255,248,220,0.8)';
      ctx.beginPath();
      ctx.arc(x + Math.random() * w, y + Math.random() * h * 0.65, 1.5 + Math.random() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (theme === 'lanterns') {
    for (let i = 0; i < 8; i += 1) {
      const lx = x + 36 + i * 44;
      const ly = y + 36 + (i % 3) * 34;
      const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 26);
      lg.addColorStop(0, '#fff7c2');
      lg.addColorStop(0.4, '#ffae42');
      lg.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, ly, 26, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Glowing sun or moon orb
    const sx = x + w * 0.5;
    const sy = y + h * 0.42;
    const sunG = ctx.createRadialGradient(sx, sy, 8, sx, sy, w * 0.34);
    sunG.addColorStop(0, 'rgba(255, 250, 224, 0.96)');
    sunG.addColorStop(0.4, 'rgba(255, 214, 158, 0.55)');
    sunG.addColorStop(1, 'rgba(255, 180, 120, 0)');
    ctx.fillStyle = sunG;
    ctx.beginPath();
    ctx.arc(sx, sy, w * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft hills / waves / snowdrifts
  ctx.fillStyle = theme === 'snow' ? '#dceaf7' : theme === 'ocean' ? '#243c6a' : 'rgba(34, 24, 48, 0.45)';
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + h * 0.7);
  ctx.quadraticCurveTo(x + w * 0.25, y + h * 0.54, x + w * 0.55, y + h * 0.68);
  ctx.quadraticCurveTo(x + w * 0.82, y + h * 0.8, x + w, y + h * 0.6);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  // Falling snow or rain details
  if (theme === 'snow' || theme === 'winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 34; i += 1) {
      ctx.beginPath();
      ctx.arc(x + Math.random() * w, y + Math.random() * h, 2 + Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'rain') {
    ctx.strokeStyle = 'rgba(210, 232, 255, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 30; i += 1) {
      const rx = x + Math.random() * w;
      const ry = y + Math.random() * h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 26);
      ctx.stroke();
    }
  }

  // Cute stylized couple silhouettes standing together close!
  const cx = x + w * 0.5;
  const by = y + h * 0.99;

  // Boy (left)
  ctx.fillStyle = '#241f35';
  ctx.beginPath();
  ctx.arc(cx - 34, by - 118, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(cx - 60, by - 94, 52, 96, 22);
  ctx.fill();

  // Girl (right, leaning slightly toward boy)
  ctx.beginPath();
  ctx.arc(cx + 28, by - 106, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 28, by - 88);
  ctx.quadraticCurveTo(cx + 58, by - 82, cx + 62, by + 2);
  ctx.lineTo(cx - 4, by + 2);
  ctx.quadraticCurveTo(cx + 2, by - 82, cx + 28, by - 88);
  ctx.fill();

  // Floating little glowing heart between them
  drawHeartShape(ctx, cx - 2, by - 160, 17, '#ff7ca8');

  // Subtle vignette frame
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

  ctx.restore();
}

function drawHeartShape(ctx, cx, cy, size, fill) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  ctx.shadowColor = fill;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(-size, -size * 0.25, -size * 0.9, -size * 1.15, 0, -size * 0.45);
  ctx.bezierCurveTo(size * 0.9, -size * 1.15, size, -size * 0.25, 0, size * 0.35);
  ctx.fill();
  ctx.restore();
}

// Create Polaroid CanvasTexture from memory object (photo or illustrated placeholder + caption)
export function createPolaroidTexture(memory, loadedImage = null) {
  const w = 384;
  const h = 460;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Soft warm Polaroid paper card
  ctx.fillStyle = '#fffcf6';
  ctx.fillRect(0, 0, w, h);

  // Subtle paper border
  ctx.strokeStyle = '#e6d9c7';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  const px = 22;
  const py = 22;
  const pw = w - 44;
  const ph = 340;

  if (loadedImage) {
    // Center-crop image into photo area
    const iw = loadedImage.width;
    const ih = loadedImage.height;
    const scale = Math.max(pw / iw, ph / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();
    ctx.drawImage(loadedImage, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
    ctx.restore();
  } else {
    drawDefaultIllustration(ctx, px, py, pw, ph, memory.theme);
  }

  // Handwritten caption at bottom
  ctx.fillStyle = '#3b2b2e';
  ctx.font = '700 38px "Caveat", cursive, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const caption = (memory.caption || memory.month).slice(0, 26);
  ctx.fillText(caption, w / 2, py + ph + 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Create glowing 3D-plane sign texture for "2027" + "Meera ♥ Aarav"
export function createMidnightSignTexture(year, partner1, partner2) {
  const w = 1024;
  const h = 340;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Soft wide golden aura
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Year text (sparkling champagne gold)
  const yearGrad = ctx.createLinearGradient(0, 30, 0, 155);
  yearGrad.addColorStop(0, '#fffdf2');
  yearGrad.addColorStop(0.5, '#ffd76b');
  yearGrad.addColorStop(1, '#f09e38');
  ctx.font = '700 128px "Playfair Display", Georgia, serif';
  ctx.shadowColor = 'rgba(255, 196, 84, 0.95)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = yearGrad;
  ctx.fillText(String(year || '2027'), w / 2, 102);

  // Subtle sparkles around year
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#fff5cf';
  const sparks = [[260, 74], [764, 72], [312, 138], [718, 136], [512, 34]];
  sparks.forEach(([sx, sy]) => {
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  // Partner names line
  const left = (partner1 || 'Meera').trim();
  const right = (partner2 || 'Aarav').trim();
  const namesFont = 'italic 700 84px "Playfair Display", Georgia, serif';
  ctx.font = namesFont;
  const gap = 82;
  const leftW = ctx.measureText(left).width;
  const rightW = ctx.measureText(right).width;
  const totalW = leftW + gap + rightW;
  const startX = w / 2 - totalW / 2;

  const nameGrad = ctx.createLinearGradient(0, 190, 0, 290);
  nameGrad.addColorStop(0, '#fff9ee');
  nameGrad.addColorStop(0.55, '#ffdca3');
  nameGrad.addColorStop(1, '#ff99b8');

  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(255, 132, 178, 0.85)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = nameGrad;
  ctx.fillText(left, startX, 240);
  ctx.fillText(right, startX + leftW + gap, 240);

  // Glowing pink-red heart in between
  drawHeartShape(ctx, startX + leftW + gap / 2, 248, 30, '#ff4d88');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Giant glowing countdown number sprite texture (5..1)
export function createCountdownNumberTexture(num) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createRadialGradient(256, 256, 15, 256, 256, 210);
  g.addColorStop(0, 'rgba(255, 224, 140, 0.45)');
  g.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 280px "Playfair Display", Georgia, serif';
  const textG = ctx.createLinearGradient(0, 120, 0, 390);
  textG.addColorStop(0, '#fffef4');
  textG.addColorStop(0.5, '#ffd76d');
  textG.addColorStop(1, '#eb9630');
  ctx.shadowColor = 'rgba(255, 198, 72, 0.95)';
  ctx.shadowBlur = 38;
  ctx.fillStyle = textG;
  ctx.fillText(String(num), 256, 266);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Soft striped hot-air balloon fabric texture
export function createBalloonTexture() {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const stripes = ['#ff6b8b', '#ffd166', '#fff2df', '#ff8c61', '#c77dff', '#ff6b8b', '#ffd166', '#fff2df'];
  const sw = w / stripes.length;
  stripes.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(i * sw, 0, sw + 1, h);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
