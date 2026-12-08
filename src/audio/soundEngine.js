/**
 * Web Audio API engine for the romantic "Best Part" ("If life is a movie...")
 * acoustic fingerpicked guitar + warm Rhodes arrangement (D Major, 75 BPM),
 * optional local MP3 clip looping on the movie chorus, cardstock page-flip SFX,
 * and Dmaj9 celebration chimes. Unlocks cleanly on iOS Safari first tap.
 */

// Exact "If life is a movie, oh you're the best part" chorus loop in D Major (75 BPM):
// | Gmaj7 | Bbmaj7 | Dmaj7 | Am7 | (x2 = 8 bars = 32 beats)
export const BEST_PART_SCORE = {
  bpm: 75,
  totalBeats: 32,
  chords: [
    // Bar 0: Gmaj7 ("If life is a movie")
    { beat: 0.0, name: 'Gmaj7', notes: [43, 50, 54, 59], dur: 2.8, vol: 0.2 },
    { beat: 2.5, name: 'Gmaj7', notes: [50, 54, 59, 62], dur: 1.5, vol: 0.12 },
    // Bar 1: Bbmaj7 ("Oh you're the best part, oh")
    { beat: 4.0, name: 'Bbmaj7', notes: [46, 53, 57, 62], dur: 2.8, vol: 0.2 },
    { beat: 6.5, name: 'Bbmaj7', notes: [53, 57, 62], dur: 1.5, vol: 0.12 },
    // Bar 2: Dmaj7 ("You're the best part, ooh")
    { beat: 8.0, name: 'Dmaj7', notes: [50, 57, 61, 66], dur: 2.8, vol: 0.2 },
    { beat: 10.5, name: 'Dmaj7', notes: [57, 61, 66], dur: 1.5, vol: 0.12 },
    // Bar 3: Am7 ("...best part, ooh")
    { beat: 12.0, name: 'Am7', notes: [45, 55, 60, 64], dur: 2.8, vol: 0.2 },
    { beat: 14.5, name: 'Am7', notes: [55, 60, 64], dur: 1.5, vol: 0.12 },

    // Bar 4: Gmaj7 ("If life is a movie")
    { beat: 16.0, name: 'Gmaj7', notes: [43, 50, 54, 59], dur: 2.8, vol: 0.2 },
    { beat: 18.5, name: 'Gmaj7', notes: [50, 54, 59, 62], dur: 1.5, vol: 0.12 },
    // Bar 5: Bbmaj7 ("Oh you're the best part, oh")
    { beat: 20.0, name: 'Bbmaj7', notes: [46, 53, 57, 62], dur: 2.8, vol: 0.2 },
    { beat: 22.5, name: 'Bbmaj7', notes: [53, 57, 62], dur: 1.5, vol: 0.12 },
    // Bar 6: Dmaj7 ("Where you go I'll follow")
    { beat: 24.0, name: 'Dmaj7', notes: [50, 57, 61, 66], dur: 2.8, vol: 0.2 },
    { beat: 26.5, name: 'Dmaj7', notes: [57, 61, 66], dur: 1.5, vol: 0.12 },
    // Bar 7: Am7 ("No matter how far...")
    { beat: 28.0, name: 'Am7', notes: [45, 55, 60, 64], dur: 2.8, vol: 0.2 },
    { beat: 30.5, name: 'Am7', notes: [55, 60, 64], dur: 1.5, vol: 0.12 },
  ],
  melody: [
    // "If life is a mo-vie" (Gmaj7)
    { beat: 0.5, midi: 74, dur: 0.55, vol: 0.26 }, // D5
    { beat: 1.0, midi: 71, dur: 0.55, vol: 0.24 }, // B4
    { beat: 1.5, midi: 69, dur: 0.55, vol: 0.24 }, // A4
    { beat: 2.0, midi: 66, dur: 0.55, vol: 0.23 }, // F#4
    { beat: 2.5, midi: 69, dur: 0.8, vol: 0.25 }, // A4
    { beat: 3.25, midi: 70, dur: 0.85, vol: 0.26 }, // Bb4 -> melts into Bbmaj7

    // "Oh you're the best part" (Bbmaj7 -> Dmaj7)
    { beat: 4.25, midi: 72, dur: 0.55, vol: 0.27 }, // C5
    { beat: 4.75, midi: 70, dur: 0.55, vol: 0.25 }, // Bb4
    { beat: 5.25, midi: 69, dur: 0.55, vol: 0.25 }, // A4
    { beat: 5.75, midi: 67, dur: 0.5, vol: 0.23 }, // G4
    { beat: 6.25, midi: 69, dur: 1.4, vol: 0.27 }, // A4

    // "...part, ooh, you're the best part" (Dmaj7 -> Am7)
    { beat: 8.0, midi: 66, dur: 1.35, vol: 0.26 }, // F#4
    { beat: 9.5, midi: 69, dur: 0.55, vol: 0.23 }, // A4
    { beat: 10.0, midi: 71, dur: 0.55, vol: 0.25 }, // B4
    { beat: 10.5, midi: 69, dur: 0.55, vol: 0.24 }, // A4
    { beat: 11.0, midi: 66, dur: 0.95, vol: 0.25 }, // F#4

    // "...part, ooh..." (Am7)
    { beat: 12.0, midi: 64, dur: 1.7, vol: 0.25 }, // E4
    { beat: 14.0, midi: 67, dur: 0.55, vol: 0.21 }, // G4
    { beat: 14.5, midi: 69, dur: 0.55, vol: 0.22 }, // A4
    { beat: 15.0, midi: 71, dur: 0.8, vol: 0.23 }, // B4

    // 2nd chorus pass: "If life is a mo-vie" (Gmaj7)
    { beat: 16.5, midi: 74, dur: 0.55, vol: 0.27 }, // D5
    { beat: 17.0, midi: 71, dur: 0.55, vol: 0.24 }, // B4
    { beat: 17.5, midi: 69, dur: 0.55, vol: 0.24 }, // A4
    { beat: 18.0, midi: 66, dur: 0.55, vol: 0.23 }, // F#4
    { beat: 18.5, midi: 69, dur: 0.8, vol: 0.25 }, // A4
    { beat: 19.25, midi: 70, dur: 0.85, vol: 0.26 }, // Bb4

    // "Oh you're the best part..." (Bbmaj7)
    { beat: 20.25, midi: 72, dur: 0.55, vol: 0.27 }, // C5
    { beat: 20.75, midi: 74, dur: 0.55, vol: 0.28 }, // D5 (tender lift)
    { beat: 21.25, midi: 70, dur: 0.55, vol: 0.25 }, // Bb4
    { beat: 21.75, midi: 69, dur: 1.75, vol: 0.27 }, // A4

    // "Where you go I'll follow" (Dmaj7)
    { beat: 24.5, midi: 74, dur: 0.55, vol: 0.25 }, // D5
    { beat: 25.0, midi: 71, dur: 0.55, vol: 0.24 }, // B4
    { beat: 25.5, midi: 69, dur: 0.55, vol: 0.24 }, // A4
    { beat: 26.0, midi: 66, dur: 0.55, vol: 0.23 }, // F#4
    { beat: 26.5, midi: 69, dur: 0.55, vol: 0.24 }, // A4
    { beat: 27.0, midi: 71, dur: 0.95, vol: 0.25 }, // B4

    // "No matter how far..." (Am7 -> loops seamlessly back to "If life is a movie")
    { beat: 28.5, midi: 74, dur: 0.55, vol: 0.25 }, // D5
    { beat: 29.0, midi: 71, dur: 0.55, vol: 0.24 }, // B4
    { beat: 29.5, midi: 69, dur: 0.55, vol: 0.24 }, // A4
    { beat: 30.0, midi: 67, dur: 0.55, vol: 0.23 }, // G4
    { beat: 30.5, midi: 64, dur: 1.45, vol: 0.25 }, // E4
  ],
};

export class SoundEngine {
  constructor(config = {}) {
    this.youtubeId = config.youtubeId || '';
    this.songUrl = config.songUrl || '';
    this.songStart = Number.isFinite(config.songStart) ? config.songStart : 71;
    this.songEnd = Number.isFinite(config.songEnd) ? config.songEnd : 91;

    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.echoInput = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.enabled = true;
    this.musicPlaying = false;
    this.schedulerId = null;
    this.loopOriginTime = 0;
    this.scheduledUpToBeat = -0.001;

    // Optional external audio track (<audio>) when user provides a custom MP3
    this.customAudio = null;
    this.usingCustomAudio = false;

    // Official YouTube IFrame Player for real "Best Part" vocal track (starts at "If life is a movie")
    this.ytPlayer = null;
    this.ytReady = false;
    this.ytPlaying = false;
    this.ytFailed = false;
    this.pendingYtPlay = false;
    this.ytLoopTimer = null;
    this.ytFallbackTimer = null;

    if (typeof window !== 'undefined' && this.youtubeId && !this.songUrl) {
      this._initYouTubePlayer();
    }
  }

  _initYouTubePlayer() {
    const host = document.getElementById('yt-music-host');
    if (!host) return;

    const mountPlayer = () => {
      if (this.ytPlayer || !window.YT?.Player) return;
      const target = document.createElement('div');
      host.innerHTML = '';
      host.appendChild(target);

      try {
        this.ytPlayer = new window.YT.Player(target, {
          width: '200',
          height: '113',
          videoId: this.youtubeId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            start: Math.floor(this.songStart),
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              this.ytReady = true;
              this.ytPlayer.setVolume?.(74);
              if (this.pendingYtPlay && this.enabled) {
                this._playYouTubeSegment();
              }
            },
            onStateChange: (ev) => {
              const YTState = window.YT?.PlayerState;
              if (!YTState) return;
              if (ev.data === YTState.PLAYING) {
                this.ytPlaying = true;
                this.pendingYtPlay = false;
                this._clearYtFallbackTimer();
                this._stopMusicLoop(); // Ensure acoustic fallback never plays on top of real vocals
                this._startYtLoopWatcher();
              } else if (ev.data === YTState.ENDED) {
                if (this.enabled) {
                  this.ytPlayer.seekTo(this.songStart, true);
                  this.ytPlayer.playVideo();
                }
              } else if (ev.data === YTState.PAUSED) {
                this.ytPlaying = false;
                this._stopYtLoopWatcher();
              }
            },
            onError: () => {
              this.ytFailed = true;
              this.ytPlaying = false;
              this.pendingYtPlay = false;
              this._clearYtFallbackTimer();
              this._stopYtLoopWatcher();
              if (this.enabled && this.ctx && !this.musicPlaying) {
                this._startMusicLoop();
              }
            },
          },
        });
      } catch {
        this.ytFailed = true;
      }
    };

    if (window.YT?.Player) {
      mountPlayer();
      return;
    }

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') prevReady();
      mountPlayer();
    };

    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        this.ytFailed = true;
        if (this.pendingYtPlay && this.enabled && this.ctx && !this.musicPlaying) {
          this._startMusicLoop();
        }
      };
      document.head.appendChild(script);
    }
  }

  _playYouTubeSegment() {
    if (!this.ytPlayer || !this.ytReady || this.ytFailed) return false;
    try {
      this.ytPlayer.unMute?.();
      this.ytPlayer.setVolume?.(74);
      const state = this.ytPlayer.getPlayerState?.();
      const cur = Number(this.ytPlayer.getCurrentTime?.() || 0);
      // Let playerVars.start handle the initial unstarted (-1) or cued (5) seek cleanly
      if (state !== -1 && state !== 5 && (cur < this.songStart - 0.5 || cur >= this.songEnd - 0.5)) {
        this.ytPlayer.seekTo?.(this.songStart, true);
      }
      this.ytPlayer.playVideo?.();
      return true;
    } catch {
      this.ytFailed = true;
      return false;
    }
  }

  _startYtLoopWatcher() {
    if (this.ytLoopTimer !== null) return;
    this.ytLoopTimer = window.setInterval(() => {
      if (!this.ytPlayer || !this.ytPlaying || !this.enabled) return;
      try {
        const t = Number(this.ytPlayer.getCurrentTime?.() || 0);
        if (this.songEnd > this.songStart + 2 && t >= this.songEnd) {
          this.ytPlayer.seekTo(this.songStart, true);
        }
      } catch {
        // Ignore transient iframe state error
      }
    }, 300);
  }

  _stopYtLoopWatcher() {
    if (this.ytLoopTimer !== null) {
      window.clearInterval(this.ytLoopTimer);
      this.ytLoopTimer = null;
    }
  }

  _scheduleYtFallback() {
    this._clearYtFallbackTimer();
    this.ytFallbackTimer = window.setTimeout(() => {
      if (!this.ytPlaying && this.enabled && !this.musicPlaying && this.ctx) {
        this._startMusicLoop();
      }
    }, 4500);
  }

  _clearYtFallbackTimer() {
    if (this.ytFallbackTimer !== null) {
      window.clearTimeout(this.ytFallbackTimer);
      this.ytFallbackTimer = null;
    }
  }

  _ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? 0.88 : 0.0001;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.42;
    this.musicGain.connect(this.masterGain);

    // Subtle warm room echo bus for dreamy acoustic ballad ambiance
    const delay = this.ctx.createDelay(1.0);
    delay.delayTime.value = 0.36;
    const echoFilter = this.ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 1450;
    const feedback = this.ctx.createGain();
    feedback.gain.value = 0.24;
    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.22;

    this.echoInput = this.ctx.createGain();
    this.echoInput.connect(delay);
    delay.connect(echoFilter);
    echoFilter.connect(feedback);
    feedback.connect(delay);
    echoFilter.connect(wetGain);
    wetGain.connect(this.musicGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.7;
    this.sfxGain.connect(this.masterGain);

    this._createNoiseBuffer();
    return true;
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.45);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
    }
    this.noiseBuffer = buffer;
  }

  _tryStartCustomAudio() {
    if (!this.songUrl || this.usingCustomAudio) return false;
    if (!this.customAudio) {
      const audio = new Audio(this.songUrl);
      audio.crossOrigin = 'anonymous';
      audio.preload = 'auto';
      audio.volume = 0.55;
      audio.addEventListener('timeupdate', () => {
        if (this.songEnd > this.songStart + 2 && audio.currentTime >= this.songEnd) {
          audio.currentTime = this.songStart;
        }
      });
      audio.addEventListener('ended', () => {
        if (!this.enabled) return;
        audio.currentTime = this.songStart;
        audio.play().catch(() => {});
      });
      audio.addEventListener('error', () => {
        this.usingCustomAudio = false;
        if (this.enabled && !this.musicPlaying) {
          this._startMusicLoop();
        }
      });
      this.customAudio = audio;
    }

    const seekAndPlay = () => {
      try {
        if (
          this.songStart > 0 &&
          (!Number.isFinite(this.customAudio.duration) || this.songStart < this.customAudio.duration - 2)
        ) {
          this.customAudio.currentTime = this.songStart;
        }
      } catch {
        // Ignore seek error before metadata loads
      }
      this.customAudio
        .play()
        .then(() => {
          this.usingCustomAudio = true;
          this._stopMusicLoop();
        })
        .catch(() => {
          this.usingCustomAudio = false;
          if (this.enabled && !this.musicPlaying) {
            this._startMusicLoop();
          }
        });
    };

    if (this.customAudio.readyState >= 1) {
      seekAndPlay();
    } else {
      this.customAudio.addEventListener('loadedmetadata', seekAndPlay, { once: true });
      this.customAudio.load();
    }
    return true;
  }

  unlockAndStartMusic() {
    this._ensureContext();
    if (!this.enabled) return;

    if (this.songUrl) {
      this._tryStartCustomAudio();
      return;
    }

    if (this.youtubeId && !this.ytFailed) {
      if (this.ytPlaying) return;
      this.pendingYtPlay = true;
      if (this.ytReady) {
        this._playYouTubeSegment();
      }
      // If YouTube takes too long or is blocked, gracefully start the acoustic fallback
      this._scheduleYtFallback();
      return;
    }

    if (this.ctx && !this.musicPlaying) {
      this._startMusicLoop();
    }
  }

  setEnabled(nextEnabled) {
    this.enabled = Boolean(nextEnabled);
    if (this.enabled) {
      this._ensureContext();
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.88 : 0.0001, now, 0.06);
    }

    if (this.customAudio) {
      if (this.enabled && this.songUrl) {
        this.customAudio.play().catch(() => {});
      } else {
        this.customAudio.pause();
      }
    }

    if (this.ytPlayer && this.ytReady && !this.ytFailed && !this.songUrl) {
      if (this.enabled) {
        this.pendingYtPlay = true;
        this._playYouTubeSegment();
        this._scheduleYtFallback();
      } else {
        this.pendingYtPlay = false;
        this._clearYtFallbackTimer();
        this._stopYtLoopWatcher();
        try {
          this.ytPlayer.pauseVideo?.();
          this.ytPlayer.mute?.();
        } catch {
          // Ignore iframe errors during teardown
        }
        this.ytPlaying = false;
      }
    }

    if (this.enabled && this.ctx && !this.usingCustomAudio && !this.ytPlaying && !this.musicPlaying) {
      if (this.songUrl) {
        this._tryStartCustomAudio();
      } else if (!this.youtubeId || this.ytFailed) {
        this._startMusicLoop();
      }
    } else if (!this.enabled) {
      this._clearYtFallbackTimer();
      this._stopMusicLoop();
    }
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  _midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  /**
   * Warm nylon / fingerpicked acoustic guitar chord rolled gently string-by-string.
   */
  _scheduleGuitarChord(notes, startTime, durationSec, volume = 0.2) {
    if (!this.ctx || !this.enabled) return;
    const perNoteVol = volume / Math.sqrt(notes.length);

    notes.forEach((midi, idx) => {
      const t = startTime + idx * 0.032; // natural fingerpick roll across strings
      const freq = this._midiToFreq(midi);

      const body = this.ctx.createOscillator();
      const pluck = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();
      const pluckGain = this.ctx.createGain();

      body.type = 'triangle';
      body.frequency.setValueAtTime(freq, t);

      pluck.type = 'sine';
      pluck.frequency.setValueAtTime(freq * 2, t);
      pluckGain.gain.setValueAtTime(0.18, t);
      pluckGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1650, t);
      filter.frequency.exponentialRampToValueAtTime(360, t + durationSec);

      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(perNoteVol, t + 0.016);
      env.gain.exponentialRampToValueAtTime(0.0008, t + durationSec + 0.35);

      body.connect(filter);
      pluck.connect(pluckGain);
      pluckGain.connect(filter);
      filter.connect(env);
      env.connect(this.musicGain);
      env.connect(this.echoInput);

      const stopAt = t + durationSec + 0.42;
      body.start(t);
      pluck.start(t);
      body.stop(stopAt);
      pluck.stop(stopAt);
    });
  }

  /**
   * Dreamy warm Rhodes / kalimba bell voice for the vocal melody line.
   */
  _scheduleMelodyNote(midi, startTime, durationSec, volume = 0.24) {
    if (!this.ctx || !this.enabled) return;
    const freq = this._midiToFreq(midi);

    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    const bell = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    const bellGain = this.ctx.createGain();

    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(freq, startTime);

    // Subtle chorus detune for warm lo-fi Rhodes feel
    oscB.type = 'sine';
    oscB.frequency.setValueAtTime(freq + 0.65, startTime);

    bell.type = 'triangle';
    bell.frequency.setValueAtTime(freq * 2, startTime);
    bellGain.gain.setValueAtTime(0.11, startTime);
    bellGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.28);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2500, startTime);
    filter.frequency.exponentialRampToValueAtTime(880, startTime + durationSec + 0.45);

    const release = Math.max(0.75, durationSec * 1.45);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume * 0.62, startTime + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + release);

    oscA.connect(filter);
    oscB.connect(filter);
    bell.connect(bellGain);
    bellGain.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);
    env.connect(this.echoInput);

    const stopAt = startTime + release + 0.08;
    oscA.start(startTime);
    oscB.start(startTime);
    bell.start(startTime);
    oscA.stop(stopAt);
    oscB.stop(stopAt);
    bell.stop(stopAt);
  }

  /**
   * Lookahead Web Audio clock scheduler so 75 BPM R&B swing never drifts on mobile.
   */
  _startMusicLoop() {
    if (this.musicPlaying || !this.ctx) return;
    this.musicPlaying = true;

    const beatSec = 60 / BEST_PART_SCORE.bpm;
    const totalBeats = BEST_PART_SCORE.totalBeats;
    const lookaheadSec = 0.25;

    this.loopOriginTime = this.ctx.currentTime + 0.08;
    this.scheduledUpToBeat = -0.001;

    const tick = () => {
      if (!this.musicPlaying || !this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const horizonBeat = (now + lookaheadSec - this.loopOriginTime) / beatSec;

      if (horizonBeat <= this.scheduledUpToBeat) return;

      const fromBeat = this.scheduledUpToBeat;
      const toBeat = horizonBeat;
      const startCycle = Math.max(0, Math.floor(fromBeat / totalBeats));
      const endCycle = Math.floor(toBeat / totalBeats);

      for (let cycle = startCycle; cycle <= endCycle; cycle++) {
        const cycleOffset = cycle * totalBeats;

        for (const ch of BEST_PART_SCORE.chords) {
          const absBeat = cycleOffset + ch.beat;
          if (absBeat > fromBeat && absBeat <= toBeat) {
            const when = this.loopOriginTime + absBeat * beatSec;
            this._scheduleGuitarChord(ch.notes, when, ch.dur * beatSec, ch.vol);
          }
        }

        for (const note of BEST_PART_SCORE.melody) {
          const absBeat = cycleOffset + note.beat;
          if (absBeat > fromBeat && absBeat <= toBeat) {
            const when = this.loopOriginTime + absBeat * beatSec;
            this._scheduleMelodyNote(note.midi, when, note.dur * beatSec, note.vol);
          }
        }
      }

      this.scheduledUpToBeat = toBeat;
    };

    tick();
    this.schedulerId = window.setInterval(tick, 90);
  }

  _stopMusicLoop() {
    this.musicPlaying = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  /**
   * Realistic handmade cardstock page-turn swoosh + gentle paper fold settle.
   */
  playPageFlip(forward = true) {
    if (!this.enabled) return;
    if (!this._ensureContext() || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    if (forward) {
      bp.frequency.setValueAtTime(780, now);
      bp.frequency.exponentialRampToValueAtTime(2100, now + 0.11);
      bp.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    } else {
      bp.frequency.setValueAtTime(1400, now);
      bp.frequency.exponentialRampToValueAtTime(640, now + 0.25);
    }

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.32, now + 0.055);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.31);

    src.connect(bp);
    bp.connect(env);
    env.connect(this.sfxGain);

    src.start(now);
    src.stop(now + 0.34);

    const tap = this.ctx.createOscillator();
    const tapGain = this.ctx.createGain();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(forward ? 210 : 175, now + 0.15);
    tap.frequency.exponentialRampToValueAtTime(85, now + 0.24);
    tapGain.gain.setValueAtTime(0.0001, now + 0.14);
    tapGain.gain.linearRampToValueAtTime(0.09, now + 0.16);
    tapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    tap.connect(tapGain);
    tapGain.connect(this.sfxGain);
    tap.start(now + 0.14);
    tap.stop(now + 0.27);
  }

  /**
   * Soft playful boop when the shy "No" button dodges.
   */
  playShyBoop() {
    if (!this.enabled || !this._ensureContext()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /**
   * Warm triumphant Dmaj9 sparkle chord matching Best Part's D Major key!
   */
  playYesCelebration() {
    if (!this.enabled || !this._ensureContext()) return;
    const now = this.ctx.currentTime;
    const notes = [62, 66, 69, 73, 76, 78]; // Dmaj9 arpeggio (D4 F#4 A4 C#5 E5 F#5)
    notes.forEach((midi, idx) => {
      this._scheduleMelodyNote(midi, now + idx * 0.085, 1.6, 0.34);
    });
  }

  dispose() {
    this._stopMusicLoop();
    this._clearYtFallbackTimer();
    this._stopYtLoopWatcher();
    if (this.ytPlayer) {
      try {
        this.ytPlayer.destroy?.();
      } catch {
        // Ignore teardown error
      }
      this.ytPlayer = null;
    }
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
