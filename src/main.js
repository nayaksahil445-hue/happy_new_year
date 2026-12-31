import './style.css';
import { DEFAULT_CONFIG, MONTHS, OUTFIT_PRESETS } from './config/defaults.js';
import {
  buildShareUrl,
  clearSavedConfig,
  exportMemoryPack,
  getWishIdFromUrl,
  importMemoryPack,
  loadCloudWish,
  loadInitialConfig,
  resizeImageFile,
  saveCloudWish,
  saveConfig,
  uploadSongFile,
} from './utils/shareState.js';
import { audioEngine } from './utils/audioEngine.js';
import { IslandScene } from './three/islandScene.js';

let config = loadInitialConfig();
let currentMode = 'explore';
let skyMood = config.defaultScene || 'sunset';
let isMuted = false;
let entered = false;
let activeTab = 'details';
let activeMonthIndex = null;
let midnightFinished = false;
let toastTimer = null;
let lastShareLink = '';
let isSavingCloud = false;
let isUploadingSong = false;
let shareErrorMsg = '';

// Build DOM shell
const app = document.querySelector('#app');
app.innerHTML = `
  <div id="sceneContainer" class="scene-container"></div>

  <!-- Intro Greeting Overlay -->
  <div id="introOverlay" class="intro-overlay">
    <div class="intro-card glass">
      <div class="intro-year" id="introYear">✨ 2027</div>
      <h1 class="intro-title" id="introTitle"></h1>
      <p class="intro-subtitle" id="introSubtitle"></p>
      <div class="intro-actions">
        <button id="enterBtn" class="btn btn-primary">Enter Our Island ✨</button>
        <button id="introCustomizeBtn" class="btn btn-secondary">Customize Wish</button>
      </div>
    </div>
  </div>

  <!-- Top Minimal HUD -->
  <div id="hudTop" class="hud-top hidden">
    <button id="brandPill" class="brand-pill glass" title="Open New Year Love Letter">
      <span class="brand-year" id="hudYear"></span>
      <span>•</span>
      <span class="brand-names" id="hudNames"></span>
    </button>
    <div class="hud-icons">
      <button id="skyToggleBtn" class="icon-btn glass" title="Toggle Sunset / Night">🌙</button>
      <button id="muteBtn" class="icon-btn glass" title="Mute / Unmute Music">🔊</button>
      <button id="letterBtn" class="icon-btn glass" title="Love Letter">💌</button>
      <button id="snapBtn" class="icon-btn glass" title="Save Screenshot">📸</button>
      <button id="customizeBtn" class="icon-btn glass" title="Customize Photos & Names">⚙️</button>
    </div>
  </div>

  <!-- Floating Reply Popup Bubble (Midnight Finale) -->
  <div id="loveBubble" class="love-bubble" title="Tap to read the full New Year note">
    <div class="love-bubble-avatar" id="bubbleAvatar">M</div>
    <div>
      <div class="love-bubble-sender" id="bubbleSender">Meera</div>
      <div class="love-bubble-text">
        <span id="bubbleMessage">Pagal ho tum 🥺❤️</span>
        <span class="love-bubble-tap">• Tap to open note</span>
      </div>
    </div>
  </div>

  <!-- Bottom Interactive Experience Dock -->
  <div id="hudBottom" class="hud-bottom hidden">
    <div id="subBar" class="sub-bar glass"></div>
    <nav class="dock glass" aria-label="Island Experiences">
      <button class="dock-btn active" data-mode="explore">🧭 Explore</button>
      <button class="dock-btn" data-mode="bonfire">🔥 Bonfire</button>
      <button class="dock-btn" data-mode="boat">🛶 Boat</button>
      <button class="dock-btn" data-mode="heart">✨ Draw Heart</button>
      <button class="dock-btn midnight-cta" data-mode="midnight">🕛 12 AM</button>
    </nav>
  </div>

  <!-- Polaroid Memory Lightbox -->
  <div id="polaroidModal" class="modal-backdrop">
    <div class="modal-card">
      <button id="closePolaroid" class="modal-close" aria-label="Close">×</button>
      <div class="polaroid-frame">
        <span id="modalMonthBadge" class="polaroid-month-badge">JAN</span>
        <img id="modalPhotoImg" class="polaroid-preview-img" alt="Memory" />
        <input id="modalCaptionInput" class="polaroid-caption-input" type="text" maxlength="28" placeholder="Write a memory..." />
      </div>
      <div class="polaroid-controls">
        <div style="display:flex;gap:6px;">
          <button id="prevMonthBtn" class="btn btn-secondary btn-sm">←</button>
          <button id="nextMonthBtn" class="btn btn-secondary btn-sm">→</button>
        </div>
        <button id="modalUploadBtn" class="btn btn-primary btn-sm">📷 Upload Photo</button>
        <input id="modalFileInput" class="file-input-hidden" type="file" accept="image/*" />
      </div>
    </div>
  </div>

  <!-- New Year Love Letter Modal -->
  <div id="letterModal" class="modal-backdrop">
    <div class="modal-card letter-card">
      <button id="closeLetter" class="modal-close" aria-label="Close">×</button>
      <div class="letter-eyebrow" id="letterYear">HAPPY NEW YEAR 2027</div>
      <h2 class="letter-title" id="letterNames">Meera ♥ Aarav</h2>
      <p class="letter-body" id="letterBody"></p>
      <div class="letter-sig" id="letterSig">Forever yours ♥</div>
      <div style="margin-top:20px;display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
        <button id="letterReplayBtn" class="btn btn-primary btn-sm">Replay 12 AM ✨</button>
        <button id="letterCustomizeBtn" class="btn btn-secondary btn-sm">Edit Wish</button>
      </div>
    </div>
  </div>

  <!-- Customize Slide-Over Drawer -->
  <div id="drawerBackdrop" class="drawer-backdrop"></div>
  <aside id="drawer" class="drawer" aria-label="Customize Wish">
    <div class="drawer-header">
      <h3 class="drawer-title">Customize Your Island</h3>
      <button id="closeDrawer" class="icon-btn glass" aria-label="Close">×</button>
    </div>
    <div class="drawer-tabs">
      <button class="tab-btn active" data-tab="details">Names & Wish</button>
      <button class="tab-btn" data-tab="photos">12 Photos</button>
      <button class="tab-btn" data-tab="share">Share & Save</button>
    </div>
    <div id="drawerBody" class="drawer-body"></div>
  </aside>

  <div id="toast" class="toast"></div>
`;

const el = (id) => document.getElementById(id);

function showToast(message) {
  const toast = el('toast');
  toast.textContent = message;
  toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

function persistConfig(showQuotaWarning = false) {
  const res = saveConfig(config);
  if (!res.ok && showQuotaWarning && res.reason === 'quota') {
    showToast('Storage full — use Export Pack to keep all 12 photos safely!');
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderBrandText() {
  el('introYear').textContent = `✨ ${config.year}`;
  el('introTitle').innerHTML = `${escapeHtml(config.partner1)}<span class="heart-inline">♥</span>${escapeHtml(config.partner2)}`;
  el('introSubtitle').textContent = config.subtitle;
  el('hudYear').textContent = config.year;
  el('hudNames').textContent = `${config.partner1} ♥ ${config.partner2}`;
  el('bubbleSender').textContent = config.popupSender || config.partner1;
  el('bubbleAvatar').textContent = (config.popupSender || config.partner1 || '♥').trim().charAt(0).toUpperCase();
  el('bubbleMessage').textContent = config.popupMessage;
  el('letterYear').textContent = `HAPPY NEW YEAR ${config.year}`;
  el('letterNames').textContent = `${config.partner1} ♥ ${config.partner2}`;
  el('letterBody').textContent = config.loveNote;
  el('letterSig').textContent = `Forever yours, ${config.partner1} ♥`;
}

function renderSubBar() {
  const subBar = el('subBar');
  if (currentMode === 'explore') {
    subBar.innerHTML = MONTHS.map(
      (m, i) => `<button class="sub-chip" data-month="${i}">${m}</button>`
    ).join('');
    subBar.querySelectorAll('.sub-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.month);
        scene.focusMonth(idx);
        openPolaroidModal(idx);
      });
    });
  } else if (currentMode === 'heart') {
    subBar.innerHTML = `
      <span class="sub-hint">Drag across the sky to draw ✨</span>
      <button id="autoHeartBtn" class="sub-chip active">Auto Heart</button>
      <button id="clearSkyBtn" class="sub-chip">Clear</button>
    `;
    el('autoHeartBtn').addEventListener('click', () => scene.autoDrawHeart());
    el('clearSkyBtn').addEventListener('click', () => scene.clearSkyDrawing());
  } else if (currentMode === 'bonfire') {
    subBar.innerHTML = `<span class="sub-hint">🔥 Cozy bonfire night under the floating clouds</span>`;
  } else if (currentMode === 'boat') {
    subBar.innerHTML = `<span class="sub-hint">🛶 Drifting together on a sea of pastel clouds</span>`;
  } else if (currentMode === 'midnight') {
    subBar.innerHTML = midnightFinished
      ? `<button id="replayBtn" class="sub-chip active">↺ Replay Countdown</button>
         <button id="openNoteBtn" class="sub-chip">💌 Read Note</button>
         <button id="saveCardBtn" class="sub-chip">📸 Save Card</button>`
      : `<span class="sub-hint">✨ Countdown to ${escapeHtml(config.year)}... look up at the clock tower!</span>`;

    if (midnightFinished) {
      el('replayBtn')?.addEventListener('click', () => triggerMidnight());
      el('openNoteBtn')?.addEventListener('click', () => openLetterModal());
      el('saveCardBtn')?.addEventListener('click', () => downloadSnapshot());
    }
  }
}

function setModeUI(mode) {
  currentMode = mode;
  document.querySelectorAll('.dock-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  if (mode !== 'midnight') {
    midnightFinished = false;
    el('loveBubble').classList.remove('show');
  }
  renderSubBar();
}

function triggerMidnight() {
  midnightFinished = false;
  el('loveBubble').classList.remove('show');
  skyMood = 'night';
  el('skyToggleBtn').textContent = '🌅';
  setModeUI('midnight');
  scene.setMode('midnight');
}

// Create the 3D Island Scene!
const scene = new IslandScene(el('sceneContainer'), config, {
  onSelectMonth: (idx) => {
    if (!entered) return;
    scene.focusMonth(idx);
    openPolaroidModal(idx);
  },
  onCountdown: (num) => {
    audioEngine.playCountdownTick(num);
  },
  onMidnight: () => {
    midnightFinished = true;
    audioEngine.playMidnightBell();
    renderSubBar();
  },
  onFirework: () => {
    audioEngine.playFireworkBurst();
  },
  onSparkle: () => {
    audioEngine.playSparkleChime();
  },
  onLovePopup: () => {
    el('loveBubble').classList.add('show');
  },
});

function getPolaroidPreviewSrc(index) {
  const tex = scene.polaroidTextures[index];
  if (tex && tex.image && typeof tex.image.toDataURL === 'function') {
    return tex.image.toDataURL('image/png');
  }
  return config.memories[index].imageData || '';
}

function openPolaroidModal(idx) {
  activeMonthIndex = idx;
  const mem = config.memories[idx];
  el('modalMonthBadge').textContent = `${mem.month} • ${config.year}`;
  el('modalCaptionInput').value = mem.caption || '';
  el('modalPhotoImg').src = mem.imageData || getPolaroidPreviewSrc(idx);
  el('polaroidModal').classList.add('open');
}

function closePolaroidModal() {
  el('polaroidModal').classList.remove('open');
  activeMonthIndex = null;
}

function openLetterModal() {
  el('letterModal').classList.add('open');
}

function closeLetterModal() {
  el('letterModal').classList.remove('open');
}

function downloadSnapshot() {
  const url = scene.captureSnapshot();
  const a = document.createElement('a');
  a.href = url;
  a.download = `newyear-${config.year}-${config.partner1}-${config.partner2}.png`
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, '-');
  a.click();
  showToast('Snapshot saved! Share it with your love 📸');
}

function openDrawer(tab = activeTab) {
  activeTab = tab;
  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  renderDrawerContent();
  el('drawer').classList.add('open');
  el('drawerBackdrop').classList.add('open');
}

function closeDrawer() {
  el('drawer').classList.remove('open');
  el('drawerBackdrop').classList.remove('open');
}

function applyConfigUpdate() {
  renderBrandText();
  scene.updateConfig(config);
  persistConfig(true);
}

function renderDrawerContent() {
  const body = el('drawerBody');

  if (activeTab === 'details') {
    body.innerHTML = `
      <div class="form-grid">
        <div class="field">
          <label>Partner 1 Name</label>
          <input id="inpP1" type="text" maxlength="16" value="${escapeHtml(config.partner1)}" />
        </div>
        <div class="field">
          <label>Partner 2 Name</label>
          <input id="inpP2" type="text" maxlength="16" value="${escapeHtml(config.partner2)}" />
        </div>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>New Year</label>
          <input id="inpYear" type="text" maxlength="8" value="${escapeHtml(config.year)}" />
        </div>
        <div class="field">
          <label>Popup Sender</label>
          <input id="inpSender" type="text" maxlength="16" value="${escapeHtml(config.popupSender)}" />
        </div>
      </div>
      <div class="field">
        <label>Subtitle on Welcome Card</label>
        <input id="inpSub" type="text" maxlength="70" value="${escapeHtml(config.subtitle)}" />
      </div>
      <div class="field">
        <label>Cute Midnight Popup Message</label>
        <input id="inpPopup" type="text" maxlength="48" value="${escapeHtml(config.popupMessage)}" />
      </div>
      <div class="field">
        <label>Full New Year Love Letter</label>
        <textarea id="inpNote">${escapeHtml(config.loveNote)}</textarea>
      </div>
      <div class="field">
        <label>Boy Shirt Color</label>
        <div class="swatch-row">
          ${OUTFIT_PRESETS.boy
            .map(
              (s) => `<button class="swatch ${config.boyShirtColor === s.value ? 'active' : ''}"
                data-boy="${s.value}" style="background:${s.value}" title="${s.label}"></button>`
            )
            .join('')}
        </div>
      </div>
      <div class="field">
        <label>Girl Dress Color</label>
        <div class="swatch-row">
          ${OUTFIT_PRESETS.girl
            .map(
              (s) => `<button class="swatch ${config.girlDressColor === s.value ? 'active' : ''}"
                data-girl="${s.value}" style="background:${s.value}" title="${s.label}"></button>`
            )
            .join('')}
        </div>
      </div>
      <label class="toggle-row">
        <span>Include Cute Ginger Cat 🐱</span>
        <input id="inpCat" type="checkbox" ${config.showCat !== false ? 'checked' : ''} />
      </label>
      <div class="share-box">
        <h4>Background Music 🎵</h4>
        <p>${
          config.songUrl
            ? `Active song: <strong>${escapeHtml(config.songName || 'Custom song')}</strong> — yeh link open karne wale ko bhi sunai dega! ✅`
            : 'Using gentle built-in music box melody, or upload an MP3/M4A song (max 4 MB) so your partner hears it too!'
        }</p>
        <div class="share-actions">
          <button id="uploadSongBtn" class="btn btn-secondary btn-sm" ${isUploadingSong ? 'disabled' : ''}>
            ${isUploadingSong ? 'Uploading song...' : '🎵 Upload Song (Max 4 MB)'}
          </button>
          <button id="resetSongBtn" class="btn btn-secondary btn-sm">Use Music Box</button>
          <input id="songFileInput" class="file-input-hidden" type="file" accept="audio/*" />
        </div>
      </div>
    `;

    const bind = (id, key) => {
      el(id).addEventListener('input', (e) => {
        config = { ...config, [key]: e.target.value };
        applyConfigUpdate();
      });
    };
    bind('inpP1', 'partner1');
    bind('inpP2', 'partner2');
    bind('inpYear', 'year');
    bind('inpSender', 'popupSender');
    bind('inpSub', 'subtitle');
    bind('inpPopup', 'popupMessage');
    bind('inpNote', 'loveNote');

    body.querySelectorAll('[data-boy]').forEach((sw) => {
      sw.addEventListener('click', () => {
        config = { ...config, boyShirtColor: sw.dataset.boy };
        applyConfigUpdate();
        renderDrawerContent();
      });
    });
    body.querySelectorAll('[data-girl]').forEach((sw) => {
      sw.addEventListener('click', () => {
        config = { ...config, girlDressColor: sw.dataset.girl };
        applyConfigUpdate();
        renderDrawerContent();
      });
    });
    el('inpCat').addEventListener('change', (e) => {
      config = { ...config, showCat: e.target.checked };
      applyConfigUpdate();
    });

    el('uploadSongBtn').addEventListener('click', () => el('songFileInput').click());
    el('songFileInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      audioEngine.loadCustomTrack(file);
      if (!entered) audioEngine.startMusic();
      isUploadingSong = true;
      renderDrawerContent();
      try {
        const uploaded = await uploadSongFile(file);
        config = { ...config, songUrl: uploaded.url, songName: uploaded.name };
        applyConfigUpdate();
        showToast(`"${uploaded.name}" uploaded — link mein bhi sunai dega! 🎵`);
      } catch (err) {
        showToast(err?.message || 'Song sirf local play ho raha hai (upload failed)');
      } finally {
        isUploadingSong = false;
        renderDrawerContent();
      }
    });
    el('resetSongBtn').addEventListener('click', () => {
      audioEngine.clearCustomTrack();
      config = { ...config, songUrl: null, songName: null };
      applyConfigUpdate();
      renderDrawerContent();
      showToast('Switched back to built-in music box ✨');
    });
  } else if (activeTab === 'photos') {
    body.innerHTML = `
      <p style="font-size:12.5px;color:var(--text-muted);margin-bottom:14px;line-height:1.45;">
        Upload up to 12 couple photos! They appear on the 12 island arches, the spinning globe, and burst into the giant glowing heart at 12 AM!
      </p>
      <div class="photos-grid">
        ${config.memories
          .map(
            (m, i) => `
          <div class="photo-slot">
            <div class="photo-slot-head">
              <span>${m.month}</span>
              ${m.imageData ? `<button data-clear-img="${i}" style="border:none;background:none;color:#ff8fa8;cursor:pointer;font-size:11px;">Reset</button>` : ''}
            </div>
            <label class="photo-thumb" title="Click to upload photo for ${m.month}">
              ${
                m.imageData
                  ? `<img src="${m.imageData}" alt="${m.month}" />`
                  : `<img src="${getPolaroidPreviewSrc(i)}" alt="${m.month}" style="opacity:0.86;" />`
              }
              <input class="file-input-hidden" type="file" accept="image/*" data-upload-idx="${i}" />
            </label>
            <input type="text" maxlength="26" value="${escapeHtml(m.caption)}" placeholder="Caption..." data-caption-idx="${i}" />
          </div>
        `
          )
          .join('')}
      </div>
    `;

    body.querySelectorAll('[data-upload-idx]').forEach((input) => {
      input.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        const idx = Number(input.dataset.uploadIdx);
        if (!file) return;
        try {
          const dataUrl = await resizeImageFile(file);
          const next = config.memories.map((m, i) =>
            i === idx ? { ...m, imageData: dataUrl } : m
          );
          config = { ...config, memories: next };
          applyConfigUpdate();
          renderDrawerContent();
          showToast(`${config.memories[idx].month} photo updated! 💖`);
        } catch {
          showToast('Could not load that image');
        }
      });
    });

    body.querySelectorAll('[data-caption-idx]').forEach((input) => {
      input.addEventListener('input', (e) => {
        const idx = Number(input.dataset.captionIdx);
        const next = config.memories.map((m, i) =>
          i === idx ? { ...m, caption: e.target.value } : m
        );
        config = { ...config, memories: next };
        applyConfigUpdate();
      });
    });

    body.querySelectorAll('[data-clear-img]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.clearImg);
        const next = config.memories.map((m, i) =>
          i === idx ? { ...m, imageData: null } : m
        );
        config = { ...config, memories: next };
        applyConfigUpdate();
        renderDrawerContent();
        showToast(`${config.memories[idx].month} reset to illustrated card`);
      });
    });
  } else if (activeTab === 'share') {
    const photoCount = config.memories.filter((m) => Boolean(m.imageData)).length;
    const waText = lastShareLink
      ? encodeURIComponent(`Happy New Year ${config.year}! ✨ Maine tumhare liye ek special 3D floating island banaya hai ❤️\n${lastShareLink}`)
      : '';
    body.innerHTML = `
      <div class="share-box" style="border-color:rgba(255,212,119,0.45);background:rgba(255,212,119,0.08);">
        <h4>1. Share Link WITH Photos &amp; Song (${photoCount}/12${config.songUrl ? ' + 🎵' : ''}) 💖</h4>
        <p>Uploads your names, captions, love letter, <strong>all ${photoCount} uploaded photos</strong>${config.songUrl ? `, and your song (<strong>${escapeHtml(config.songName || 'custom')}</strong>)` : ''} into a short link — anyone who opens it sees every photo and hears your song automatically!</p>
        <div class="share-actions">
          <button id="createCloudLinkBtn" class="btn btn-primary btn-sm" ${isSavingCloud ? 'disabled' : ''}>
            ${isSavingCloud ? 'Uploading photos...' : '🔗 Create Photo Share Link'}
          </button>
          ${lastShareLink ? `<a href="https://wa.me/?text=${waText}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm" style="text-decoration:none;">💬 Send on WhatsApp</a>` : ''}
        </div>
        ${
          lastShareLink
            ? `<div style="margin-top:10px;">
                 <input id="generatedLinkInput" type="text" readonly value="${escapeHtml(lastShareLink)}" style="width:100%;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,212,119,0.45);background:rgba(0,0,0,0.3);color:#fff6e8;font-size:12px;" />
               </div>`
            : ''
        }
        ${
          shareErrorMsg
            ? `<p style="margin-top:10px;margin-bottom:0;color:#ffadc6;font-size:12px;">${escapeHtml(shareErrorMsg)}</p>`
            : ''
        }
      </div>
      <div class="share-box">
        <h4>2. Offline Backup — Memory Pack (.json) 📦</h4>
        <p>Works even without cloud storage! Exports all 12 photos &amp; settings into 1 file to send on WhatsApp. Receiver taps <strong>Import Pack</strong> to view every photo.</p>
        <div class="share-actions">
          <button id="exportPackBtn" class="btn btn-secondary btn-sm">Export Pack (.json)</button>
          <button id="importPackBtn" class="btn btn-secondary btn-sm">Import Pack</button>
          <input id="importFileInput" class="file-input-hidden" type="file" accept=".json,application/json" />
        </div>
      </div>
      <div class="share-box">
        <h4>3. Quick Text-Only Link</h4>
        <p>Copies names, captions, outfit colors &amp; love note inside the URL (does not include uploaded photos).</p>
        <div class="share-actions">
          <button id="copyLinkBtn" class="btn btn-secondary btn-sm">Copy Text Link</button>
        </div>
      </div>
      <div class="share-box">
        <h4>4. Save Screenshot 📸</h4>
        <p>Tip: Trigger <strong>12 AM</strong> first so the giant heart collage &amp; fireworks appear, then click Save Snapshot!</p>
        <div class="share-actions">
          <button id="drawerSnapBtn" class="btn btn-secondary btn-sm">Save Snapshot</button>
        </div>
      </div>
      <div class="share-box">
        <h4>Reset to Demo</h4>
        <p>Restore the default Meera ♥ Aarav 2027 island settings.</p>
        <button id="resetAllBtn" class="btn btn-secondary btn-sm">Reset Everything</button>
      </div>
    `;

    el('createCloudLinkBtn').addEventListener('click', async () => {
      if (isSavingCloud) return;
      isSavingCloud = true;
      shareErrorMsg = '';
      renderDrawerContent();
      try {
        const result = await saveCloudWish(config);
        lastShareLink = result.url;
        try {
          await navigator.clipboard.writeText(result.url);
          showToast('Link with ALL photos copied! Send it on WhatsApp 💖');
        } catch {
          showToast('Photo link created! Copy it from the box below.');
        }
      } catch (err) {
        if (err?.code === 'STORAGE_NOT_CONFIGURED') {
          shareErrorMsg =
            'Cloud storage abhi enable nahi hai. Vercel Dashboard → Storage → Create Blob Store enable karo, phir redeploy karo — uske baad har link mein saare photos automatically dikhenge!';
        } else {
          shareErrorMsg = err?.message || 'Upload failed. Please try again.';
        }
      } finally {
        isSavingCloud = false;
        renderDrawerContent();
      }
    });

    el('generatedLinkInput')?.addEventListener('click', (e) => {
      e.target.select();
    });

    el('copyLinkBtn').addEventListener('click', async () => {
      const url = buildShareUrl(config);
      try {
        await navigator.clipboard.writeText(url);
        showToast('Text-only wish link copied! 💌');
      } catch {
        window.prompt('Copy this link:', url);
      }
    });

    el('exportPackBtn').addEventListener('click', () => {
      exportMemoryPack(config);
      showToast('Memory Pack downloaded 📦');
    });

    el('importPackBtn').addEventListener('click', () => el('importFileInput').click());
    el('importFileInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        config = await importMemoryPack(file);
        applyConfigUpdate();
        showToast('Memory Pack loaded with all photos! 💖');
        renderDrawerContent();
      } catch {
        showToast('Invalid memory pack file');
      }
    });

    el('drawerSnapBtn').addEventListener('click', () => downloadSnapshot());

    el('resetAllBtn').addEventListener('click', () => {
      clearSavedConfig();
      config = structuredClone(DEFAULT_CONFIG);
      applyConfigUpdate();
      renderDrawerContent();
      showToast('Island reset to demo!');
    });
  }
}

// Wire top-level event listeners
el('enterBtn').addEventListener('click', () => {
  entered = true;
  el('introOverlay').classList.add('hidden');
  el('hudTop').classList.remove('hidden');
  el('hudBottom').classList.remove('hidden');
  audioEngine.startMusic();
  scene.setEntered(true);
  renderSubBar();
});

el('introCustomizeBtn').addEventListener('click', () => {
  entered = true;
  el('introOverlay').classList.add('hidden');
  el('hudTop').classList.remove('hidden');
  el('hudBottom').classList.remove('hidden');
  audioEngine.startMusic();
  scene.setEntered(true);
  renderSubBar();
  openDrawer('details');
});

el('skyToggleBtn').addEventListener('click', () => {
  skyMood = skyMood === 'sunset' ? 'night' : 'sunset';
  scene.setSkyMood(skyMood);
  el('skyToggleBtn').textContent = skyMood === 'sunset' ? '🌙' : '🌅';
});

el('muteBtn').addEventListener('click', () => {
  isMuted = !isMuted;
  audioEngine.setMuted(isMuted);
  el('muteBtn').textContent = isMuted ? '🔇' : '🔊';
});

el('brandPill').addEventListener('click', () => openLetterModal());
el('letterBtn').addEventListener('click', () => openLetterModal());
el('snapBtn').addEventListener('click', () => downloadSnapshot());
el('customizeBtn').addEventListener('click', () => openDrawer('details'));
el('loveBubble').addEventListener('click', () => openLetterModal());

document.querySelectorAll('.dock-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode;
    if (mode === 'midnight') {
      triggerMidnight();
    } else {
      setModeUI(mode);
      scene.setMode(mode);
    }
  });
});

// Polaroid modal listeners
el('closePolaroid').addEventListener('click', closePolaroidModal);
el('polaroidModal').addEventListener('click', (e) => {
  if (e.target === el('polaroidModal')) closePolaroidModal();
});
el('prevMonthBtn').addEventListener('click', () => {
  if (activeMonthIndex === null) return;
  const next = (activeMonthIndex + 11) % 12;
  scene.focusMonth(next);
  openPolaroidModal(next);
});
el('nextMonthBtn').addEventListener('click', () => {
  if (activeMonthIndex === null) return;
  const next = (activeMonthIndex + 1) % 12;
  scene.focusMonth(next);
  openPolaroidModal(next);
});
el('modalCaptionInput').addEventListener('input', (e) => {
  if (activeMonthIndex === null) return;
  const next = config.memories.map((m, i) =>
    i === activeMonthIndex ? { ...m, caption: e.target.value } : m
  );
  config = { ...config, memories: next };
  applyConfigUpdate();
});
el('modalUploadBtn').addEventListener('click', () => el('modalFileInput').click());
el('modalFileInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file || activeMonthIndex === null) return;
  try {
    const dataUrl = await resizeImageFile(file);
    const next = config.memories.map((m, i) =>
      i === activeMonthIndex ? { ...m, imageData: dataUrl } : m
    );
    config = { ...config, memories: next };
    applyConfigUpdate();
    el('modalPhotoImg').src = dataUrl;
    showToast(`${config.memories[activeMonthIndex].month} photo updated! 💖`);
  } catch {
    showToast('Could not load that image');
  }
});

// Love letter modal listeners
el('closeLetter').addEventListener('click', closeLetterModal);
el('letterModal').addEventListener('click', (e) => {
  if (e.target === el('letterModal')) closeLetterModal();
});
el('letterReplayBtn').addEventListener('click', () => {
  closeLetterModal();
  triggerMidnight();
});
el('letterCustomizeBtn').addEventListener('click', () => {
  closeLetterModal();
  openDrawer('details');
});

// Drawer listeners
el('closeDrawer').addEventListener('click', closeDrawer);
el('drawerBackdrop').addEventListener('click', closeDrawer);
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    renderDrawerContent();
  });
});

// Initial render
renderBrandText();
renderSubBar();

// Pre-load saved custom song URL if already persisted locally
if (config.songUrl) {
  audioEngine.loadCustomTrackUrl(config.songUrl);
}

// Auto-load shared wish WITH all uploaded photos AND song if ?id=... is in the URL!
const sharedWishId = getWishIdFromUrl();
if (sharedWishId) {
  showToast('Loading your special memories... ✨');
  loadCloudWish(sharedWishId)
    .then((loaded) => {
      config = loaded;
      renderBrandText();
      scene.updateConfig(config);
      if (config.songUrl) {
        audioEngine.loadCustomTrackUrl(config.songUrl);
      }
      if (el('drawer').classList.contains('open')) renderDrawerContent();
      showToast(
        config.songUrl
          ? `Loaded ${config.partner1} ♥ ${config.partner2}'s photos & song! 🎵💖`
          : `Loaded ${config.partner1} ♥ ${config.partner2}'s wish with photos! 💖`
      );
    })
    .catch(() => {
      showToast('Could not load shared wish link.');
    });
}
