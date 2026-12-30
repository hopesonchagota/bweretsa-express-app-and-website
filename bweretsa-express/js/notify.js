// Phone & browser pop-up notifications with sound, vibration, and tap-to-open support.

const TITLES = {
  order: 'Bweretsa Express · New Order',
  status: 'Bweretsa Express · Order Update',
  message: 'Bweretsa Express · New Message',
  info: 'Bweretsa Express',
};

export function notifPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission; // 'granted' | 'denied' | 'default'
}

export function playChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const playTone = (freq, start, dur) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };
    playTone(660, now, 0.14);
    playTone(880, now + 0.13, 0.22);
    setTimeout(() => { try { ctx.close(); } catch { /* ignore */ } }, 600);
  } catch { /* audio may be muted or blocked before interaction */ }
}

export async function showPopupNotif(n = {}) {
  const title = n.title || TITLES[n.type] || 'Bweretsa Express';
  const body = n.text || n.body || 'You have a new update.';
  const link = n.link || '#/account/notifications';
  playChime();
  if (notifPermission() !== 'granted') return false;
  const opts = {
    body,
    icon: 'icons/bweretsa-icon.jpg',
    badge: 'icons/bweretsa-icon.jpg',
    tag: n.id ? 'bx-' + n.id : 'bx-' + (n.type || 'info') + '-' + Date.now(),
    renotify: true,
    vibrate: [140, 70, 140],
    data: { link },
  };
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) {
        await reg.showNotification(title, opts);
        return true;
      }
    }
  } catch { /* fall back to window Notification */ }
  try {
    const popup = new Notification(title, opts);
    popup.onclick = () => {
      window.focus();
      if (link.startsWith('#')) location.hash = link;
      else location.href = link;
      popup.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function requestPhoneNotifs() {
  if (notifPermission() === 'unsupported') return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      try { localStorage.removeItem('bx_notif_dismissed'); } catch { /* ignore */ }
      await showPopupNotif({
        type: 'info',
        title: 'Bweretsa Express',
        text: 'Notifications are ON! You will get alerts for new orders, messages, and status updates.',
        link: '#/account/notifications',
      });
    }
    return result;
  } catch {
    return notifPermission();
  }
}

export function shouldPromptBanner() {
  if (notifPermission() !== 'default') return false;
  try { return localStorage.getItem('bx_notif_dismissed') !== '1'; } catch { return true; }
}

export function dismissPromptBanner() {
  try { localStorage.setItem('bx_notif_dismissed', '1'); } catch { /* ignore */ }
}
