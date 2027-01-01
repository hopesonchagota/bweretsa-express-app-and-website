// Theme & background manager: lets customers and admins theme the whole app with any color or photo.
import { sb, state, h, $, $$, modal, toast, guard, compressImage, uploadPublic, isAdminRole } from './lib.js?v=36';
import { setting } from './data.js?v=36';

const THEME_KEY = 'bx_theme_v1';

export const PRESET_THEMES = [
  { name: 'Classic', bg: '#F2F4F7', isDefault: true },
  { name: 'Pink', bg: '#FF7AA8' },
  { name: 'Blush', bg: '#FFD6E5' },
  { name: 'Sky', bg: '#8EC5FC' },
  { name: 'Mint', bg: '#7ED9B0' },
  { name: 'Cream', bg: '#FFE2B3' },
  { name: 'Lavender', bg: '#C4B0F9' },
  { name: 'Night', bg: '#111827' },
];

export const FONT_STYLES = [
  {
    key: 'modern',
    name: 'Modern',
    head: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif",
    body: "'Plus Jakarta Sans', system-ui, sans-serif",
  },
  {
    key: 'rounded',
    name: 'Rounded',
    head: "'Nunito', system-ui, sans-serif",
    body: "'Nunito', system-ui, sans-serif",
  },
  {
    key: 'classy',
    name: 'Classy',
    head: "'Playfair Display', Georgia, serif",
    body: "'DM Sans', system-ui, sans-serif",
  },
  {
    key: 'sharp',
    name: 'Sharp',
    head: "'Space Grotesk', system-ui, sans-serif",
    body: "'DM Sans', system-ui, sans-serif",
  },
  {
    key: 'playful',
    name: 'Playful',
    head: "'Quicksand', system-ui, sans-serif",
    body: "'Quicksand', system-ui, sans-serif",
  },
  {
    key: 'sleek',
    name: 'Sleek',
    head: "'DM Sans', system-ui, sans-serif",
    body: "'DM Sans', system-ui, sans-serif",
  },
];

const FONT_MAP = Object.fromEntries(FONT_STYLES.map((f) => [f.key, f]));
const safeFontKey = (v) => (FONT_MAP[v] ? v : 'modern');

const HEX_RE = /^#[0-9a-f]{6}$/i;
const SAFE_DATA_IMG_RE = /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_HTTP_URL_RE = /^https?:\/\/[^\s"'()<>]+$/i;

function safeBgHex(v, fallback = '#F2F4F7') {
  const s = String(v || '').trim();
  return HEX_RE.test(s) ? s : fallback;
}

function safeImageUrl(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (SAFE_DATA_IMG_RE.test(s) || SAFE_HTTP_URL_RE.test(s)) return s;
  return '';
}

function safeOverlay(v, fallback = 15) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(80, Math.round(n)));
}

function safeTextMode(v) {
  return v === 'light' || v === 'dark' ? v : 'auto';
}

function hexToRgb(hex) {
  const c = safeBgHex(hex).slice(1);
  return {
    r: parseInt(c.slice(0, 2), 16),
    g: parseInt(c.slice(2, 4), 16),
    b: parseInt(c.slice(4, 6), 16),
  };
}

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((n) => n.toString(16).padStart(2, '0')).join('');
}

function shiftHex(hex, amt) {
  const { r, g, b } = hexToRgb(hex);
  if (amt < 0) {
    const f = 1 + amt;
    return rgbToHex(r * f, g * f, b * f);
  }
  return rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
}

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  return r * 0.299 + g * 0.587 + b * 0.114;
}

function isDarkHex(hex) {
  return luminance(hex) < 138;
}

function isClassicColor(hex) {
  return safeBgHex(hex).toLowerCase() === '#f2f4f7';
}

export function getDefaultTheme() {
  return {
    bg: safeBgHex(setting('app_theme_bg', '#F2F4F7')),
    photo: safeImageUrl(setting('app_theme_photo', '')),
    overlay: safeOverlay(setting('app_theme_overlay', '15')),
    textMode: safeTextMode(setting('app_theme_text', 'auto')),
    photoDark: setting('app_theme_photo_dark', 'off') === 'on',
    solidCards: setting('app_theme_solid', 'off') === 'on',
    font: safeFontKey(setting('app_theme_font', 'modern')),
  };
}

export function getPersonalTheme() {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (!raw) return null;
    const t = JSON.parse(raw);
    if (!t || typeof t !== 'object') return null;
    return {
      bg: safeBgHex(t.bg),
      photo: safeImageUrl(t.photo),
      overlay: safeOverlay(t.overlay, 15),
      textMode: safeTextMode(t.textMode),
      photoDark: Boolean(t.photoDark),
      solidCards: Boolean(t.solidCards),
      font: safeFontKey(t.font),
    };
  } catch {
    return null;
  }
}

export function getActiveTheme() {
  return getPersonalTheme() || getDefaultTheme();
}

function ensureBgLayer() {
  let layer = document.getElementById('bxBgLayer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'bxBgLayer';
    layer.setAttribute('aria-hidden', 'true');
    const tint = document.createElement('div');
    tint.id = 'bxBgTint';
    layer.appendChild(tint);
    document.body.prepend(layer);
  }
  return layer;
}

export function applyTheme(theme = getActiveTheme()) {
  const t = {
    bg: safeBgHex(theme?.bg),
    photo: safeImageUrl(theme?.photo),
    overlay: safeOverlay(theme?.overlay, 15),
    textMode: safeTextMode(theme?.textMode),
    photoDark: Boolean(theme?.photoDark),
    solidCards: Boolean(theme?.solidCards),
    font: safeFontKey(theme?.font),
  };

  const root = document.documentElement;
  const fontSpec = FONT_MAP[t.font] || FONT_MAP.modern;
  root.style.setProperty('--font-head', fontSpec.head);
  root.style.setProperty('--font-body', fontSpec.body);
  const layer = ensureBgLayer();
  const tint = document.getElementById('bxBgTint');
  const hasPhoto = Boolean(t.photo);
  const customActive = hasPhoto || !isClassicColor(t.bg);

  root.style.setProperty('--bg', t.bg);
  layer.style.backgroundColor = t.bg;
  if (hasPhoto) {
    layer.style.backgroundImage = `url("${t.photo}")`;
    layer.classList.add('has-photo');
  } else {
    layer.style.backgroundImage = 'none';
    layer.classList.remove('has-photo');
  }

  // Decide whether text should be light (white) or dark (ink) for sharp readability.
  let useDark = false;
  if (t.textMode === 'light') useDark = true;
  else if (t.textMode === 'dark') useDark = false;
  else if (hasPhoto) useDark = t.photoDark;
  else useDark = isDarkHex(t.bg);

  if (tint) {
    if (hasPhoto) {
      const alpha = (t.overlay / 100).toFixed(2);
      tint.style.background = useDark
        ? `rgba(8, 12, 24, ${alpha})`
        : `rgba(255, 255, 255, ${alpha})`;
    } else {
      tint.style.background = 'transparent';
    }
  }

  // Compute harmonious full-app theme variables so the ENTIRE app adopts the color or shows the photo vividly.
  const deepChrome = useDark ? rgba(t.bg, hasPhoto ? 0.42 : 0.92) : rgba(shiftHex(t.bg, -0.22), hasPhoto ? 0.46 : 0.94);
  const surfaceBg = t.solidCards
    ? (useDark ? '#1e293b' : '#ffffff')
    : hasPhoto
      ? (useDark ? 'rgba(10, 14, 28, 0.34)' : 'rgba(255, 255, 255, 0.32)')
      : (useDark ? shiftHex(t.bg, 0.08) : shiftHex(t.bg, 0.22));
  const surfaceStrong = t.solidCards
    ? (useDark ? '#273449' : '#f8fafc')
    : hasPhoto
      ? (useDark ? 'rgba(10, 14, 28, 0.50)' : 'rgba(255, 255, 255, 0.46)')
      : (useDark ? shiftHex(t.bg, 0.14) : shiftHex(t.bg, -0.09));
  const borderCol = useDark
    ? 'rgba(255, 255, 255, 0.26)'
    : hasPhoto
      ? 'rgba(11, 37, 69, 0.22)'
      : rgba(shiftHex(t.bg, -0.45), 0.28);
  const inkCol = useDark ? '#ffffff' : '#101b33';
  const muteCol = useDark ? 'rgba(255, 255, 255, 0.84)' : 'rgba(16, 27, 51, 0.78)';
  const chromeInk = useDark ? '#ffffff' : '#0b192c';
  const inputBg = hasPhoto
    ? (useDark ? 'rgba(10, 14, 28, 0.62)' : 'rgba(255, 255, 255, 0.72)')
    : (useDark ? shiftHex(t.bg, 0.12) : shiftHex(t.bg, 0.48));

  root.style.setProperty('--th-chrome', hasPhoto ? (useDark ? 'rgba(10, 14, 28, 0.48)' : 'rgba(255, 255, 255, 0.44)') : deepChrome);
  root.style.setProperty('--th-chrome-ink', hasPhoto ? inkCol : (useDark ? '#ffffff' : chromeInk));
  root.style.setProperty('--th-surface', surfaceBg);
  root.style.setProperty('--th-surface-strong', surfaceStrong);
  root.style.setProperty('--th-border', borderCol);
  root.style.setProperty('--th-ink', inkCol);
  root.style.setProperty('--th-mute', muteCol);
  root.style.setProperty('--th-input', inputBg);
  root.style.setProperty('--th-hero', hasPhoto ? (useDark ? 'rgba(10, 14, 28, 0.34)' : 'rgba(255, 255, 255, 0.26)') : shiftHex(t.bg, useDark ? 0.06 : -0.14));
  root.style.setProperty('--th-dialog', hasPhoto ? (useDark ? 'rgba(15, 23, 42, 0.86)' : 'rgba(255, 255, 255, 0.88)') : (useDark ? shiftHex(t.bg, 0.08) : shiftHex(t.bg, 0.30)));

  document.body.classList.toggle('theme-custom', customActive);
  document.body.classList.toggle('theme-dark', customActive && useDark);
  document.body.classList.toggle('theme-light', customActive && !useDark);
  document.body.classList.toggle('theme-photo', hasPhoto);
  document.body.classList.toggle('theme-solid', Boolean(t.solidCards));
}

function savePersonalTheme(t) {
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify({
      bg: safeBgHex(t.bg),
      photo: safeImageUrl(t.photo),
      overlay: safeOverlay(t.overlay, 15),
      textMode: safeTextMode(t.textMode),
      photoDark: Boolean(t.photoDark),
      solidCards: Boolean(t.solidCards),
      font: safeFontKey(t.font),
    }));
    return true;
  } catch {
    return false;
  }
}

async function samplePhotoAndCompress(file) {
  if (!file || !file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') {
    throw new Error('Please choose a JPG, PNG, or WebP photo.');
  }
  const compressed = await compressImage(file, 1080, 0.72);
  let photoDark = false;
  try {
    const bmp = await createImageBitmap(compressed);
    const c = document.createElement('canvas');
    c.width = 24;
    c.height = 24;
    const g = c.getContext('2d');
    g.drawImage(bmp, 0, 0, 24, 24);
    const d = g.getImageData(0, 0, 24, 24).data;
    let sum = 0;
    const px = 24 * 24;
    for (let i = 0; i < d.length; i += 4) {
      sum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    }
    photoDark = (sum / px) < 138;
  } catch { /* fallback to light text if needed */ }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      if (!SAFE_DATA_IMG_RE.test(url)) reject(new Error('Unsupported photo format.'));
      else resolve(url);
    };
    reader.onerror = () => reject(new Error('Could not read that photo.'));
    reader.readAsDataURL(compressed);
  });
  return { dataUrl, photoDark };
}

export function openThemeModal() {
  const current = { ...getActiveTheme() };
  let pendingFile = null;
  let draft = { ...current };
  const admin = isAdminRole();

  const m = modal('Theme & background', h`
    <div id="themeEditor">
      <p class="small muted" style="margin-top:0">Your chosen color or photo themes the <b>whole app</b>. Only text and product/customer photos stay sharp on top.</p>

      <label style="margin-top:6px">Font style</label>
      <div class="font-grid">
        ${FONT_STYLES.map((f) => h`
          <button type="button" class="font-chip ${draft.font === f.key ? 'active' : ''}" data-font="${f.key}" style="font-family:${f.head}">
            <b>Aa</b>
            <small style="font-family:${f.body}">${f.name}</small>
          </button>`)}
      </div>

      <label style="margin-top:12px">Quick colors</label>
      <div class="swatch-grid">
        ${PRESET_THEMES.map((p) => h`
          <button type="button" class="swatch ${draft.bg.toLowerCase() === p.bg.toLowerCase() && !draft.photo ? 'active' : ''}" data-bg="${p.bg}" title="${p.name}">
            <span class="swatch-dot" style="background:${p.bg}"></span>
            <small>${p.name}</small>
          </button>`)}
      </div>

      <div class="field-row" style="margin-top:10px;align-items:end">
        <div>
          <label for="thColor">Any custom color</label>
          <input id="thColor" type="color" value="${draft.bg}" style="height:44px;padding:4px;cursor:pointer">
        </div>
        <div>
          <label for="thTextMode">Text contrast</label>
          <select id="thTextMode">
            <option value="auto" ${draft.textMode === 'auto' ? 'selected' : ''}>Auto (smart)</option>
            <option value="light" ${draft.textMode === 'light' ? 'selected' : ''}>White text</option>
            <option value="dark" ${draft.textMode === 'dark' ? 'selected' : ''}>Dark text</option>
          </select>
        </div>
      </div>

      <label for="thPhoto">Background photo (e.g. anime, wallpaper, anything)</label>
      <input id="thPhoto" type="file" accept="image/jpeg,image/png,image/webp">
      <div class="pinterest-box">
        <a class="btn sm ghost" href="https://www.pinterest.com/search/pins/?q=phone%20wallpaper%20aesthetic" target="_blank" rel="noopener noreferrer">&#128204; Browse wallpapers on Pinterest</a>
        <div class="row" style="gap:6px;margin-top:6px">
          <a class="chip" href="https://www.pinterest.com/search/pins/?q=anime%20wallpaper" target="_blank" rel="noopener noreferrer">Anime</a>
          <a class="chip" href="https://www.pinterest.com/search/pins/?q=pink%20aesthetic%20wallpaper" target="_blank" rel="noopener noreferrer">Pink</a>
          <a class="chip" href="https://www.pinterest.com/search/pins/?q=dark%20minimal%20wallpaper" target="_blank" rel="noopener noreferrer">Dark</a>
        </div>
        <p class="small muted" style="margin:6px 0 0">Save a picture you like from Pinterest, then upload it above. Use images for your own personal background only (don't publish copyrighted photos as the default for everyone).</p>
      </div>
      <div id="thPreviewWrap" class="theme-preview-wrap" ${draft.photo ? '' : 'hidden'}>
        <img id="thPreviewImg" src="${draft.photo || ''}" alt="Background preview">
        <button type="button" class="btn sm ghost" id="thRemovePhoto">Remove photo</button>
      </div>

      <div id="thOverlayWrap" ${draft.photo ? '' : 'hidden'}>
        <label for="thOverlay">Light tint over photo (<span id="thOverlayVal">${draft.overlay}</span>%)</label>
        <input id="thOverlay" type="range" min="0" max="75" step="5" value="${draft.overlay}">
      </div>

      <label class="check" style="margin-top:10px">
        <input id="thSolid" type="checkbox" ${draft.solidCards ? 'checked' : ''}>
        Use solid boxes behind text (off = full theme shows through)
      </label>

      <div class="row between" style="margin-top:16px">
        <button type="button" class="btn ghost sm" id="thReset">Reset to default</button>
        <button type="button" class="btn" id="thSave">Save my theme</button>
      </div>

      ${admin ? h`
        <div class="card" style="margin-top:14px;padding:12px;border-left:4px solid var(--orange)">
          <b class="small">Admin option</b>
          <p class="small muted" style="margin:4px 0 8px">Save this full theme as the default for everyone who hasn't chosen their own.</p>
          <button type="button" class="btn navy sm block" id="thSaveDefault">Set as default for everyone</button>
        </div>` : ''}
    </div>
  `);

  const root = m.el;
  const colorInp = $('#thColor', root);
  const textModeSel = $('#thTextMode', root);
  const solidInp = $('#thSolid', root);
  const photoInp = $('#thPhoto', root);
  const previewWrap = $('#thPreviewWrap', root);
  const previewImg = $('#thPreviewImg', root);
  const overlayWrap = $('#thOverlayWrap', root);
  const overlayInp = $('#thOverlay', root);
  const overlayVal = $('#thOverlayVal', root);

  const syncPreview = () => {
    colorInp.value = draft.bg;
    textModeSel.value = draft.textMode;
    solidInp.checked = Boolean(draft.solidCards);
    previewWrap.hidden = !draft.photo;
    overlayWrap.hidden = !draft.photo;
    if (draft.photo) previewImg.src = draft.photo;
    overlayInp.value = String(draft.overlay);
    overlayVal.textContent = String(draft.overlay);
    $$('.swatch', root).forEach((b) => {
      b.classList.toggle('active', b.dataset.bg.toLowerCase() === draft.bg.toLowerCase() && !draft.photo);
    });
    $$('.font-chip', root).forEach((b) => {
      b.classList.toggle('active', b.dataset.font === draft.font);
    });
    applyTheme(draft);
  };

  let saved = false;
  const origOverlay = m.el.closest('.overlay');
  origOverlay.addEventListener('click', (e) => {
    if (!saved && (e.target === origOverlay || e.target.closest('[data-close]'))) {
      applyTheme(getActiveTheme());
    }
  });

  $$('.font-chip', root).forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.font = safeFontKey(btn.dataset.font);
      syncPreview();
    });
  });

  $$('.swatch', root).forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.bg = btn.dataset.bg;
      draft.photo = '';
      draft.photoDark = false;
      draft.textMode = 'auto';
      draft.solidCards = false;
      pendingFile = null;
      photoInp.value = '';
      syncPreview();
    });
  });

  colorInp.addEventListener('input', () => {
    draft.bg = safeBgHex(colorInp.value);
    draft.photo = '';
    draft.solidCards = false;
    pendingFile = null;
    photoInp.value = '';
    syncPreview();
  });

  textModeSel.addEventListener('change', () => {
    draft.textMode = safeTextMode(textModeSel.value);
    syncPreview();
  });

  solidInp.addEventListener('change', () => {
    draft.solidCards = solidInp.checked;
    syncPreview();
  });

  overlayInp.addEventListener('input', () => {
    draft.overlay = safeOverlay(overlayInp.value, 15);
    syncPreview();
  });

  photoInp.addEventListener('change', async () => {
    const file = photoInp.files[0];
    if (!file) return;
    try {
      const { dataUrl, photoDark } = await samplePhotoAndCompress(file);
      pendingFile = file;
      draft.photo = dataUrl;
      draft.photoDark = photoDark;
      draft.overlay = 12;
      draft.solidCards = false;
      draft.textMode = 'auto';
      syncPreview();
    } catch (err) {
      toast(err.message || 'Could not load that photo.', 'error');
      photoInp.value = '';
    }
  });

  $('#thRemovePhoto', root).addEventListener('click', () => {
    draft.photo = '';
    draft.photoDark = false;
    pendingFile = null;
    photoInp.value = '';
    syncPreview();
  });

  $('#thReset', root).addEventListener('click', () => {
    localStorage.removeItem(THEME_KEY);
    saved = true;
    applyTheme(getDefaultTheme());
    toast('Reset to default theme.', 'success');
    m.close();
  });

  $('#thSave', root).addEventListener('click', () => {
    if (!savePersonalTheme(draft)) {
      toast('That photo is too large to save on this device. Try a smaller photo.', 'error');
      return;
    }
    saved = true;
    applyTheme(draft);
    toast('Theme saved!', 'success');
    m.close();
  });

  $('#thSaveDefault', root)?.addEventListener('click', (e) => guard(e.target, async () => {
    let photoUrl = draft.photo;
    if (pendingFile) {
      const compressed = await compressImage(pendingFile, 1280, 0.78);
      photoUrl = await uploadPublic('backgrounds', compressed, { compress: false });
    } else if (photoUrl && photoUrl.startsWith('data:')) {
      throw new Error('Please choose the photo file again to publish it as the default background.');
    }
    const rows = [
      { key: 'app_theme_bg', value: safeBgHex(draft.bg) },
      { key: 'app_theme_photo', value: safeImageUrl(photoUrl) },
      { key: 'app_theme_overlay', value: String(safeOverlay(draft.overlay, 15)) },
      { key: 'app_theme_text', value: safeTextMode(draft.textMode) },
      { key: 'app_theme_photo_dark', value: draft.photoDark ? 'on' : 'off' },
      { key: 'app_theme_solid', value: draft.solidCards ? 'on' : 'off' },
      { key: 'app_theme_font', value: safeFontKey(draft.font) },
    ];
    const { error } = await sb.from('settings').upsert(rows, { onConflict: 'key' });
    if (error) throw error;
    rows.forEach((r) => { state.settings[r.key] = r.value; });
    draft.photo = safeImageUrl(photoUrl);
    savePersonalTheme(draft);
    saved = true;
    applyTheme(draft);
    toast('Default theme saved for all visitors!', 'success');
    m.close();
  }));
}
