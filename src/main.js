import './style.css';
import { resolveBookConfig } from './config.js';
import { TOTAL_STATES } from './scene/bookMath.js';
import { buildAllBookTextures } from './art/spreadArt.js';
import { BookScene } from './scene/BookScene.js';
import { SoundEngine } from './audio/soundEngine.js';

const config = resolveBookConfig(window.location.search);

const el = {
  canvasHost: document.getElementById('canvas-host'),
  loadingOverlay: document.getElementById('loading-overlay'),
  errorOverlay: document.getElementById('error-overlay'),
  errorDetail: document.getElementById('error-detail'),
  btnReload: document.getElementById('btn-reload'),
  spreadBadge: document.getElementById('spread-badge'),
  spreadLabel: document.getElementById('spread-label'),
  spreadHint: document.getElementById('spread-hint'),
  btnResetView: document.getElementById('btn-reset-view'),
  btnSound: document.getElementById('btn-sound'),
  iconSoundOn: document.getElementById('icon-sound-on'),
  iconSoundOff: document.getElementById('icon-sound-off'),
  navTray: document.getElementById('nav-tray'),
  btnPrev: document.getElementById('btn-prev'),
  btnNext: document.getElementById('btn-next'),
  btnNextLabel: document.getElementById('btn-next-label'),
  pageDots: document.getElementById('page-dots'),
  confessionTray: document.getElementById('confession-tray'),
  confessionTease: document.getElementById('confession-tease'),
  btnYes: document.getElementById('btn-yes'),
  btnYesLabel: document.getElementById('btn-yes-label'),
  btnNo: document.getElementById('btn-no'),
  btnNoLabel: document.getElementById('btn-no-label'),
  btnBackFromConfession: document.getElementById('btn-back-from-confession'),
  celebrationTray: document.getElementById('celebration-tray'),
  celebrationTitle: document.getElementById('celebration-title'),
  celebrationNote: document.getElementById('celebration-note'),
  btnMoreHearts: document.getElementById('btn-more-hearts'),
  btnReplay: document.getElementById('btn-replay'),
};

// Apply configurable copy
el.btnYesLabel.textContent = config.yesLabel;
el.btnNoLabel.textContent = config.noLabel;
el.celebrationTitle.textContent = config.celebrationTitle;
el.celebrationNote.textContent = config.celebrationNote;
if (config.recipientName) {
  document.title = `For ${config.recipientName} | 3D Pop-Up Booklet`;
}

const sound = new SoundEngine(config);
let bookScene = null;
let noPressCount = 0;
let accepted = false;
const dotButtons = [];

function updateSoundIcon(isEnabled) {
  el.btnSound.setAttribute('aria-pressed', String(isEnabled));
  el.iconSoundOn.classList.toggle('is-hidden', !isEnabled);
  el.iconSoundOff.classList.toggle('is-hidden', isEnabled);
}

function buildPageDots() {
  el.pageDots.innerHTML = '';
  dotButtons.length = 0;

  config.spreads.forEach((spread, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'page-dot';
    if (idx === TOTAL_STATES - 1) {
      btn.classList.add('is-confession');
    }
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-label', spread.label);
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    btn.addEventListener('click', () => {
      sound.unlockAndStartMusic();
      goToState(idx);
    });
    el.pageDots.appendChild(btn);
    dotButtons.push(btn);
  });
}

function syncUI(state) {
  const meta = config.spreads[state] || config.spreads[0];
  const sepIdx = meta.label.indexOf(' · ');
  if (sepIdx !== -1) {
    el.spreadBadge.textContent = meta.label.slice(0, sepIdx);
    el.spreadLabel.textContent = meta.label.slice(sepIdx + 3);
  } else {
    el.spreadBadge.textContent = state === 0 ? 'Sampul' : 'Akhir';
    el.spreadLabel.textContent = meta.label;
  }
  el.spreadHint.textContent = meta.shortHint;

  dotButtons.forEach((btn, idx) => {
    const active = idx === state;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  const isCover = state === 0;
  const isConfession = state === TOTAL_STATES - 1;

  el.btnPrev.disabled = isCover;
  el.btnNext.disabled = isConfession;
  el.btnNextLabel.textContent = isCover ? 'Buka' : 'Lanjut';

  // Use crimson CTA accent on Cover ("Buka"), espresso ink on mid-pages so crimson lands on key moments
  el.btnNext.classList.toggle('btn-primary', isCover);
  el.btnNext.classList.toggle('btn-ink', !isCover);

  // Swap bottom dock cleanly between Reading Mode, Confession Mode, and Celebration Mode
  el.navTray.classList.toggle('is-hidden', isConfession);
  el.confessionTray.classList.toggle('is-hidden', !isConfession || accepted);
  el.celebrationTray.classList.toggle('is-hidden', !isConfession || !accepted);
}

function goToState(targetState) {
  if (!bookScene) return;
  const prevState = bookScene.getState();
  const changed = bookScene.setState(targetState);
  if (changed) {
    sound.playPageFlip(targetState > prevState);
  }
}

function handleNoPress() {
  sound.unlockAndStartMusic();
  sound.playShyBoop();

  const reply = config.noReplies[Math.min(noPressCount, config.noReplies.length - 1)];
  noPressCount += 1;

  el.confessionTease.textContent = reply;
  el.confessionTease.classList.remove('is-hidden');

  // Gently emphasize Yes and nudge No cleanly while keeping tap target comfortable (>=44px)
  const yesScale = Math.min(1 + noPressCount * 0.05, 1.2);
  const noScale = Math.max(1 - noPressCount * 0.03, 0.92);
  const nudgeX = noPressCount % 2 === 1 ? 8 : -8;

  el.btnYes.style.transform = `scale(${yesScale})`;
  el.btnNo.style.transform = `translateX(${nudgeX}px) scale(${noScale})`;

  if (noPressCount >= config.noReplies.length) {
    el.btnNoLabel.textContent = 'Pencet yang merah';
  }
}

function handleYesPress() {
  sound.unlockAndStartMusic();
  sound.playYesCelebration();
  accepted = true;
  el.btnYes.style.transform = '';
  el.btnNo.style.transform = '';
  bookScene?.triggerCelebration();
  syncUI(bookScene ? bookScene.getState() : TOTAL_STATES - 1);
}

function resetConfessionFlow() {
  accepted = false;
  noPressCount = 0;
  el.confessionTease.classList.add('is-hidden');
  el.btnNoLabel.textContent = config.noLabel;
  el.btnYes.style.transform = '';
  el.btnNo.style.transform = '';
  goToState(0);
}

function bindControls() {
  el.btnReload.addEventListener('click', () => window.location.reload());

  el.btnSound.addEventListener('click', () => {
    const enabled = sound.toggle();
    updateSoundIcon(enabled);
  });

  el.btnResetView.addEventListener('click', () => {
    sound.unlockAndStartMusic();
    bookScene?.resetView();
  });

  el.btnPrev.addEventListener('click', () => {
    sound.unlockAndStartMusic();
    if (bookScene) goToState(bookScene.getState() - 1);
  });

  el.btnNext.addEventListener('click', () => {
    sound.unlockAndStartMusic();
    if (bookScene) goToState(bookScene.getState() + 1);
  });

  el.btnBackFromConfession.addEventListener('click', () => {
    sound.unlockAndStartMusic();
    goToState(TOTAL_STATES - 2);
  });

  el.btnNo.addEventListener('click', handleNoPress);
  el.btnYes.addEventListener('click', handleYesPress);

  el.btnMoreHearts.addEventListener('click', () => {
    sound.unlockAndStartMusic();
    sound.playYesCelebration();
    bookScene?.triggerCelebration();
  });

  el.btnReplay.addEventListener('click', () => {
    sound.unlockAndStartMusic();
    resetConfessionFlow();
  });

  // Unlock iOS Safari Web Audio silently on first touch/pointer interaction
  const unlockOnce = () => {
    sound.unlockAndStartMusic();
    window.removeEventListener('pointerdown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });

  // Full keyboard navigation (R-32)
  window.addEventListener('keydown', (e) => {
    if (!bookScene) return;
    const tag = document.activeElement?.tagName;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      sound.unlockAndStartMusic();
      goToState(bookScene.getState() + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      sound.unlockAndStartMusic();
      goToState(bookScene.getState() - 1);
    } else if (e.key === ' ' && tag !== 'BUTTON') {
      e.preventDefault();
      sound.unlockAndStartMusic();
      if (bookScene.getState() < TOTAL_STATES - 1) {
        goToState(bookScene.getState() + 1);
      }
    } else if (e.key === 'Home') {
      e.preventDefault();
      goToState(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      goToState(TOTAL_STATES - 1);
    } else if (e.key === 'Escape') {
      bookScene.resetView();
    } else if (e.key.toLowerCase() === 'm') {
      const enabled = sound.toggle();
      updateSoundIcon(enabled);
    }
  });
}

async function init() {
  buildPageDots();
  bindControls();
  updateSoundIcon(sound.enabled);

  // Wait briefly for handwritten Google Font so canvas cover/confession lettering uses Patrick Hand!
  try {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 1400)),
      ]);
    }
  } catch {
    // Fallback font handles rendering cleanly if offline
  }

  try {
    const textures = await buildAllBookTextures(config);
    bookScene = new BookScene(el.canvasHost, config, textures, {
      onStateChange: (state) => syncUI(state),
      onBookTap: () => {
        sound.unlockAndStartMusic();
        const cur = bookScene.getState();
        if (cur < TOTAL_STATES - 1) {
          goToState(cur + 1);
        }
      },
    });
    syncUI(0);

    // Smooth fade-out of loading screen
    el.loadingOverlay.classList.add('is-fading');
    window.setTimeout(() => {
      el.loadingOverlay.classList.add('is-hidden');
    }, 340);
  } catch (err) {
    el.loadingOverlay.classList.add('is-hidden');
    el.errorOverlay.classList.remove('is-hidden');
    if (err?.message) {
      el.errorDetail.textContent = `Detail: ${err.message}. Coba buka di Chrome atau Safari versi terbaru.`;
    }
  }
}

init();
