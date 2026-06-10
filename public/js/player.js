/* Демонстрация экрана (как в Discord).
   Админ делится экраном/окном → у всех на чёрном экране видеотрансляция. Зрители только смотрят. */
import { state, amAdmin } from './state.js';
import { $, toast } from './ui.js';

let capStream = null; // локальный захват (только у админа)

export function initPlayer() {
  $('#btn-fullscreen').addEventListener('click', toggleFullscreen);
  initOverlay();
}

/* ---------- Запуск/остановка захвата экрана (у админа) ---------- */
export async function startScreenShare() {
  try {
    capStream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 60, max: 60 }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch { toast('Демонстрация отменена', ''); return null; }
  capStream.getVideoTracks()[0].addEventListener('ended', () => window.dispatchEvent(new Event('cast-ended')));
  return capStream;
}
export function stopCapture() { if (capStream) capStream.getTracks().forEach((t) => { try { t.stop(); } catch {} }); capStream = null; }
export function isCapturing() { return !!capStream; }

/* ---------- Состояние от сервера ---------- */
export function applyVideoSet(video) {
  state.room.video = video;
  const sv = $('#screen-video'); const vp = $('#viewport'); const empty = $('#viewport-empty');
  if (video && video.kind === 'screen') {
    // ждём поток (придёт по WebRTC); до него — чёрный экран без подсказки
    if (empty) empty.style.display = 'none';
  } else {
    sv.srcObject = null; sv.style.display = 'none'; vp.classList.remove('has-content');
    if (empty) empty.style.display = '';
  }
}

/* ---------- Просмотр трансляции ---------- */
let wantSound = false, unmuteArmed = false;
export function setScreenStream(stream, muted) {
  const sv = $('#screen-video'); const empty = $('#viewport-empty');
  if (!stream) { sv.srcObject = null; sv.style.display = 'none'; $('#viewport').classList.remove('has-content'); if (empty) empty.style.display = ''; wantSound = false; return; }
  if (sv.srcObject !== stream) sv.srcObject = stream;
  sv.playsInline = true; sv.setAttribute('playsinline', '');
  wantSound = !muted;            // админу — своё превью без звука (нет эха); зрителю — со звуком
  sv.muted = !!muted; sv.style.display = 'block';
  if (empty) empty.style.display = 'none';
  $('#viewport').classList.add('has-content');
  playScreen(sv);
}
// Мобильные браузеры не дают автозапуск видео СО ЗВУКОМ без жеста пользователя.
// Поэтому показываем картинку сразу (при блокировке — без звука), а звук
// включаем по первому касанию/клику. Так демонстрация никогда не остаётся чёрной.
function playScreen(sv) {
  sv.play().catch(() => { sv.muted = true; sv.play().catch(() => {}); if (wantSound) armUnmute(sv); });
}
function armUnmute(sv) {
  if (unmuteArmed) return; unmuteArmed = true;
  const un = () => {
    unmuteArmed = false;
    if (wantSound) { sv.muted = false; sv.play().catch(() => {}); }
    document.removeEventListener('pointerdown', un); document.removeEventListener('touchstart', un); document.removeEventListener('keydown', un);
  };
  document.addEventListener('pointerdown', un); document.addEventListener('touchstart', un, { passive: true }); document.addEventListener('keydown', un);
}

/* ---------- Полный экран + панель ---------- */
function toggleFullscreen() { const vp = $('#viewport'); if (!document.fullscreenElement) { vp.requestFullscreen?.().catch(() => {}); vp.classList.add('fs'); armCatch(); revealPanel(); } else { document.exitFullscreen?.(); exitFs(); } }
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) exitFs(); else { $('#viewport').classList.add('fs'); armCatch(); revealPanel(); } });
function exitFs() { const vp = $('#viewport'); vp.classList.remove('fs', 'idle'); $('#fs-panel').classList.remove('show'); }
export function isFullscreen() { return $('#viewport').classList.contains('fs'); }

let idleTimer;
function armCatch() { const c = $('#fs-catch'); if (c) c.style.pointerEvents = 'auto'; }
function revealPanel() {
  const vp = $('#viewport'); if (!vp.classList.contains('fs')) return;
  vp.classList.remove('idle'); $('#fs-panel').classList.add('show');
  const c = $('#fs-catch'); if (c) c.style.pointerEvents = 'none';
  clearTimeout(idleTimer); idleTimer = setTimeout(() => { vp.classList.add('idle'); $('#fs-panel').classList.remove('show'); armCatch(); }, 5000);
}
function initOverlay() {
  const c = $('#fs-catch');
  if (c) { c.addEventListener('pointermove', revealPanel); c.addEventListener('pointerdown', revealPanel); c.addEventListener('touchstart', revealPanel, { passive: true }); }
  document.addEventListener('pointermove', () => { if (isFullscreen() && $('#fs-panel').classList.contains('show')) revealPanel(); }, { passive: true });
}
