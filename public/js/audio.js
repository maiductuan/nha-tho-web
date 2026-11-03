// ============================================================================
// CATHEDRAL AUDIO ENGINE (Zero-Static Native HTML5 Media + Clean WebAudio SFX)
//   • MP3 Hymns, Holy Mass Choir Hymns & Vietnamese Neural Voices (/api/tts)
//     play via standalone HTMLAudioElements + native element.setSinkId() —
//     avoiding Chromium's createMediaElementSource / sample-rate mismatch buzz
//     ("tiếng rè") when switching to Headphones, Bluetooth, HDMI, or VB-Cable!
//   • Sanctuary Bells & Pipe Organ Synth use a dedicated playback-buffered
//     AudioContext rebuilt cleanly at the active output device's native sampleRate.
// ============================================================================

const HANDS_FREE_REGEX = /hands-free|ag audio|\bhfp\b|headset.*bluetooth/i;

export class CathedralAudio {
  constructor() {
    this.ctx = null;
    this.activeCtxSinkId = '';
    this.unlocked = false;

    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.ttsEnabled = true;
    this.musicVolume = 0.35;
    this.sfxVolume = 0.75;
    this.ttsVolume = 0.90;

    this.masterMusicGain = null;
    this.masterSfxGain = null;
    this.reverbNode = null;
    this.organFilter = null;
    this.sfxBus = null;

    this.organTimer = null;
    this.chordStep = 0;
    this.lastCommentSfxAt = 0;

    this.speechQueue = [];
    this.isSpeaking = false;
    this.isLiturgicalLoopRunning = false;
    this.isDuckedForSpeech = false;
    this.activeTtsAbort = null;
    this.liturgicalSessionToken = 0;
    this.pendingLiturgicalBundle = null;
    this.currentLiturgicalBundle = null;
    this.priestVoiceStyle = 'warm_baritone';

    // Standalone HTML5 Audio elements (NEVER wrapped in createMediaElementSource!)
    this.musicMode = 'playlist'; // 'playlist' | 'organ_synth'
    this.playlist = [];
    this.currentTrackIndex = 0;
    this.currentTrackFile = '';
    this.musicShuffle = false;
    this.hymnAudioEl = null;
    this.massHymnAudioEl = null;
    this.ttsAudioEl = null;
    this.confessAudioEl = null;
    this.noelAudioEl = null;
    this.bellAudioEl = null;
    this.pendingBellTrack = null;
    this._bellStopTimer = null;
    this.isBellTowerRinging = false;
    this.volumeRampTimers = new WeakMap();
    this.onTrackChanged = null;
    this.onNoelTrackChanged = null;

    // Outdoor Courtyard / Hang Đá Bêlem Noel Playlist Zone (z > 31.8)
    this.inCourtyard = false;
    this.noelTrackIndex = 0;
    this.noelPlaylist = [
      {
        filename: '01-dem-thanh-vo-cung.mp3',
        title: '🎄 Đêm Thánh Vô Cùng (Silent Night — Hòa Tấu)',
        url: '/music/noel/01-dem-thanh-vo-cung.mp3?v=studio2'
      },
      {
        filename: '02-hang-belem-o-holy-night.mp3',
        title: '🌟 Hang Bêlem — Đêm Hồng Ân (O Holy Night)',
        url: '/music/noel/02-hang-belem-o-holy-night.mp3?v=studio2'
      },
      {
        filename: '03-niem-vui-cho-the-gioi.mp3',
        title: '🕯️ Sao Sáng Bêlem (Bethlehem Christmas)',
        url: '/music/noel/03-niem-vui-cho-the-gioi.mp3?v=studio2'
      },
      {
        filename: '04-hay-den-hoi-cac-tin-huu.mp3',
        title: '🦌 Tiếng Chuông Giáng Sinh Dịu Êm (Jingle Bells Calm)',
        url: '/music/noel/04-hay-den-hoi-cac-tin-huu.mp3?v=studio2'
      },
      {
        filename: '05-mung-chua-giang-sinh.mp3',
        title: '🔔 Khúc Nhạc Mừng Giáng Sinh (Deck the Halls)',
        url: '/music/noel/05-mung-chua-giang-sinh.mp3?v=studio2'
      }
    ];

    // Private 1-on-1 Confessional Voice Channel (strictly local to this browser only!)
    this.inConfessionalBooth = false;
    this.confessionalVoiceEnabled = true;
    this.isConfessSpeaking = false;
    this.confessPausedByGlobalMute = false;
    this.activeConfessTurnId = null;
    this.confessSpeechToken = 0;
    this.activeConfessAbort = null;
    this.onConfessSpeechStateChange = null;

    // Output Device Routing ('' = Windows Default, or specific sinkId)
    this.localMuted = false;
    this.localMasterVolume = 1.0;
    this.sinkId = '';
    this.sinkLabelHint = '';
    this.resolvedSinkId = '';
    this._switchingSinkPromise = null;

    // Authentic Holy Mass Liturgical Soundscape
    this.inHolyMass = false;
    this.activeMassHymnKey = '';
    this.activeMassHymnBaseSpec = null;
    this.massStepStartedAtLocal = 0;
    this.pendingMassHymn = null;
    this.massHymnPauseTimer = null;
    this.massHymnPhraseEndTimer = null;
    this.currentMassHymnTargetVol = 0;

    // Meditative Catholic communion organ chord progression (MIDI notes)
    this.chordProgression = [
      [48, 60, 64, 67, 72], // C major
      [47, 59, 62, 67, 74], // G/B
      [45, 57, 60, 64, 72], // Am
      [43, 55, 59, 64, 71], // Em/G
      [41, 53, 60, 65, 69], // F
      [40, 52, 60, 64, 67], // C/E
      [38, 50, 57, 62, 65], // Dm
      [43, 55, 60, 62, 67], // Gsus4
      [43, 55, 59, 62, 67], // G
      [41, 53, 57, 60, 69], // Fmaj7
      [43, 55, 59, 62, 65], // G7 gentle
      [48, 55, 60, 64, 72]  // C resolve
    ];

    this.ensureMediaElements();

    // Auto-recover if Windows audio devices are plugged/unplugged while LIVE
    if (typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === 'function') {
      let deviceChangeTimer = null;
      navigator.mediaDevices.addEventListener('devicechange', () => {
        clearTimeout(deviceChangeTimer);
        deviceChangeTimer = setTimeout(() => {
          if (this.unlocked) {
            this.setOutputDevice(this.sinkId, this.sinkLabelHint, { forceRebuildCtx: true }).catch(() => {});
          }
        }, 550);
      });
    }
  }

  midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  clampVol(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.min(1, Math.max(0, n));
  }

  cancelMediaRamp(el) {
    if (!el) return;
    const prev = this.volumeRampTimers.get(el);
    if (prev) {
      clearInterval(prev);
      this.volumeRampTimers.delete(el);
    }
  }

  rampMediaVolume(el, targetVolume, durationMs = 240, onComplete = null) {
    if (!el) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }
    this.cancelMediaRamp(el);
    const target = this.clampVol(targetVolume);
    const start = this.clampVol(el.volume);

    if (durationMs <= 30 || Math.abs(target - start) < 0.01) {
      el.volume = target;
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    const stepMs = 30;
    const totalSteps = Math.max(1, Math.round(durationMs / stepMs));
    let step = 0;

    const timer = setInterval(() => {
      step++;
      const t = Math.min(1, step / totalSteps);
      // Smooth cosine ease
      const eased = 0.5 - 0.5 * Math.cos(t * Math.PI);
      el.volume = this.clampVol(start + (target - start) * eased);
      if (t >= 1) {
        this.cancelMediaRamp(el);
        el.volume = target;
        if (typeof onComplete === 'function') onComplete();
      }
    }, stepMs);

    this.volumeRampTimers.set(el, timer);
  }

  getTargetBgHymnVolume() {
    if (this.inCourtyard || this.inHolyMass || this.localMuted || !this.musicEnabled) return 0;
    const boothScale = this.inConfessionalBooth ? 0.24 : 1.0;
    const duckScale = this.isDuckedForSpeech ? 0.42 : 1.0;
    const bellDuck = this.isBellTowerRinging ? 0.03 : 1.0;
    const gentleBase = Math.min(0.20, this.musicVolume * 0.50);
    return this.clampVol(gentleBase * boothScale * duckScale * bellDuck * this.localMasterVolume);
  }

  getTargetMassHymnVolume() {
    if (this.inCourtyard || this.localMuted || this.musicVolume <= 0) return 0;
    const boothScale = this.inConfessionalBooth ? 0.14 : 1.0;
    const bellDuck = this.isBellTowerRinging ? 0.04 : 1.0;
    return this.clampVol(
      Math.min(0.88, Math.max(0.42, this.musicVolume * 1.32)) * boothScale * bellDuck * this.localMasterVolume
    );
  }

  getTargetTtsVolume() {
    if (this.inCourtyard || this.localMuted || !this.ttsEnabled) return 0;
    const boothScale = this.inConfessionalBooth ? 0.10 : 1.0;
    return this.clampVol(this.ttsVolume * boothScale * this.localMasterVolume);
  }

  getTargetNoelVolume() {
    if (!this.inCourtyard || this.localMuted || !this.musicEnabled) return 0;
    const bellDuck = this.isBellTowerRinging ? 0.03 : 1.0;
    const gentleNoel = Math.min(0.32, Math.max(0.16, this.musicVolume * 0.72));
    return this.clampVol(gentleNoel * bellDuck * this.localMasterVolume);
  }

  getTargetConfessionalVoiceVolume() {
    if (this.localMuted || !this.confessionalVoiceEnabled) return 0;
    const baseVol = Math.max(0.78, Number.isFinite(this.ttsVolume) && this.ttsVolume > 0 ? this.ttsVolume : 0.90);
    return this.clampVol(baseVol * this.localMasterVolume);
  }

  getTargetBellVolume() {
    if (this.localMuted) return 0;
    return 1.0;
  }

  ensureMediaElements() {
    if (!this.hymnAudioEl) {
      this.hymnAudioEl = new Audio();
      this.hymnAudioEl.preload = 'auto';
      this.hymnAudioEl.loop = true; // Strictly play only the Admin-selected track until Admin changes it
      this.hymnAudioEl.muted = Boolean(this.localMuted);
      this.hymnAudioEl.volume = this.getTargetBgHymnVolume();
    }

    if (!this.massHymnAudioEl) {
      this.massHymnAudioEl = new Audio();
      this.massHymnAudioEl.preload = 'none';
      this.massHymnAudioEl.muted = Boolean(this.localMuted);
      this.massHymnAudioEl.volume = 0;
    }

    if (!this.ttsAudioEl) {
      this.ttsAudioEl = new Audio();
      this.ttsAudioEl.preload = 'none';
      this.ttsAudioEl.muted = Boolean(this.localMuted);
      this.ttsAudioEl.volume = this.getTargetTtsVolume();
    }

    if (!this.confessAudioEl) {
      this.confessAudioEl = new Audio();
      this.confessAudioEl.preload = 'none';
      this.confessAudioEl.muted = Boolean(this.localMuted);
      this.confessAudioEl.volume = this.getTargetConfessionalVoiceVolume();
    }

    if (!this.noelAudioEl) {
      this.noelAudioEl = new Audio();
      this.noelAudioEl.preload = 'none';
      this.noelAudioEl.loop = false;
      this.noelAudioEl.muted = Boolean(this.localMuted);
      this.noelAudioEl.volume = 0;
      this.noelAudioEl.addEventListener('ended', () => {
        if (this.inCourtyard) {
          this.nextNoelTrack();
        }
      });
      this.noelAudioEl.addEventListener('error', () => {
        if (this.inCourtyard && this.noelPlaylist.length > 1) {
          setTimeout(() => {
            if (this.inCourtyard) this.nextNoelTrack();
          }, 600);
        }
      });
    }

    if (!this.bellAudioEl) {
      this.bellAudioEl = new Audio('/music/bells/chuong-nha-tho-diem-gio.mp3');
      this.bellAudioEl.preload = 'auto';
      this.bellAudioEl.loop = false;
      this.bellAudioEl.muted = Boolean(this.localMuted);
      this.bellAudioEl.volume = this.getTargetBellVolume();
      this.bellAudioEl.addEventListener('ended', () => {
        this.restoreMusicAfterBellTower();
      });
    }
  }

  async applySinkToMediaElement(el, targetId) {
    if (!el || typeof el.setSinkId !== 'function') return;
    const currentSink = String(el.sinkId || '');
    if (currentSink === targetId) return;

    const wasPlaying = !el.paused && !el.ended && Boolean(el.src);
    try {
      await el.setSinkId(targetId);
      if (wasPlaying && el.paused) {
        await el.play().catch(() => {});
      }
    } catch (_e) {
      // Fallback gracefully to default output if OS rejected sinkId
      if (targetId !== '') {
        try {
          await el.setSinkId('');
          if (wasPlaying && el.paused) {
            await el.play().catch(() => {});
          }
        } catch (_e2) {}
      }
    }
  }

  initContext() {
    this.ensureMediaElements();
    if (this.ctx) return;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const sinkOpt = this.resolvedSinkId || '';
    try {
      // Passing sinkId + latencyHint:'playback' initializes WebAudio natively at the target
      // headphone/cable sampleRate with a smooth hardware buffer (zero WASAPI underrun static!)
      const opts = { latencyHint: 'playback' };
      if (sinkOpt && 'setSinkId' in AudioCtx.prototype) {
        opts.sinkId = sinkOpt;
      }
      this.ctx = new AudioCtx(opts);
      this.activeCtxSinkId = sinkOpt;
    } catch (_err) {
      try {
        this.ctx = new AudioCtx({ latencyHint: 'playback' });
        this.activeCtxSinkId = '';
        if (sinkOpt && typeof this.ctx.setSinkId === 'function') {
          this.ctx.setSinkId(sinkOpt).then(() => {
            this.activeCtxSinkId = sinkOpt;
          }).catch(() => {});
        }
      } catch (_err2) {
        return;
      }
    }

    this.buildWebAudioGraph();
  }

  buildWebAudioGraph() {
    if (!this.ctx) return;

    const organCanPlay = !this.inHolyMass && !this.localMuted && this.musicEnabled && this.musicMode === 'organ_synth';
    this.masterMusicGain = this.ctx.createGain();
    this.masterMusicGain.gain.value = organCanPlay ? this.musicVolume : 0;

    this.masterSfxGain = this.ctx.createGain();
    this.masterSfxGain.gain.value = !this.localMuted && this.sfxEnabled ? this.sfxVolume : 0;

    // Only build stereo stone-cathedral convolution reverb when hardware sampleRate >= 32kHz
    // (avoids overloading narrowband Bluetooth headset endpoints)
    const useReverb = (this.ctx.sampleRate || 48000) >= 32000;
    if (useReverb) {
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.buildCathedralImpulse(2.6, 2.5);
    } else {
      this.reverbNode = null;
    }

    // Warm low-pass filter on organ synth bus
    this.organFilter = this.ctx.createBiquadFilter();
    this.organFilter.type = 'lowpass';
    this.organFilter.frequency.value = 1750;
    this.organFilter.Q.value = 0.6;

    const organDry = this.ctx.createGain();
    organDry.gain.value = useReverb ? 0.48 : 0.85;
    this.organFilter.connect(organDry);
    organDry.connect(this.masterMusicGain);

    if (this.reverbNode) {
      const organWet = this.ctx.createGain();
      organWet.gain.value = 0.68;
      this.organFilter.connect(this.reverbNode);
      this.reverbNode.connect(organWet);
      organWet.connect(this.masterMusicGain);
    }
    this.masterMusicGain.connect(this.ctx.destination);

    // Sanctuary Bell & Chime SFX bus
    this.sfxBus = this.ctx.createGain();
    const sfxDry = this.ctx.createGain();
    sfxDry.gain.value = useReverb ? 0.74 : 0.95;
    this.sfxBus.connect(sfxDry);
    sfxDry.connect(this.masterSfxGain);

    if (this.reverbNode) {
      this.sfxBus.connect(this.reverbNode);
      const sfxReverbTap = this.ctx.createGain();
      sfxReverbTap.gain.value = 0.42;
      this.reverbNode.connect(sfxReverbTap);
      sfxReverbTap.connect(this.masterSfxGain);
    }

    this.masterSfxGain.connect(this.ctx.destination);
  }

  buildCathedralImpulse(durationSec, decay) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = this.ctx.createBuffer(2, length, rate);
    const invLen = length > 0 ? 1 / length : 0;
    const attackSamples = rate * 0.04;
    const invAttack = attackSamples > 0 ? 1 / attackSamples : 1;
    const fastDecay25 = decay === 2.5;

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const u = 1 - i * invLen;
        const decayEnv = fastDecay25 ? u * u * Math.sqrt(u) : Math.pow(u, decay);
        const env = decayEnv * (i < attackSamples ? i * invAttack : 1);
        const white = Math.random() * 2 - 1;
        prev = prev * 0.78 + white * 0.22;
        data[i] = prev * env * 0.80;
      }
    }
    return impulse;
  }

  supportsOutputSelection() {
    const hasAudioElSink = typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const hasCtxSink = Boolean(AudioCtx && 'setSinkId' in AudioCtx.prototype);
    return hasAudioElSink || hasCtxSink;
  }

  async listOutputDevices({ requestPermission = false } = {}) {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') {
      return [];
    }

    let rawDevices = [];
    try {
      rawDevices = await navigator.mediaDevices.enumerateDevices();
    } catch (_e) {
      return [];
    }

    const alreadyHasLabels = rawDevices.some(
      (d) => d.kind === 'audiooutput' && d.deviceId !== 'default' && d.deviceId !== 'communications' && Boolean(d.label)
    );

    // Only request temporary permission if browser hid device labels — and NEVER leave mic open
    // (Wait 650ms after closing mic track so Bluetooth headphones exit HFP Call Mode back to Stereo!)
    if (requestPermission && !alreadyHasLabels && typeof navigator.mediaDevices.getUserMedia === 'function') {
      try {
        const nonBtMic = rawDevices.find(
          (d) => d.kind === 'audioinput' && d.label && !/bluetooth|hands-free|airpods|buds|headset/i.test(d.label)
        );
        const audioConstraint = nonBtMic && nonBtMic.deviceId
          ? { deviceId: { exact: nonBtMic.deviceId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false }
          : { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
        const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint, video: false });
        stream.getTracks().forEach((t) => t.stop());
        await new Promise((r) => setTimeout(r, 650));
        rawDevices = await navigator.mediaDevices.enumerateDevices();
      } catch (_e) {}
    }

    // Filter out Windows 'communications' virtual device (which forces noisy Hands-Free telephony mode!)
    const rawOutputs = rawDevices.filter(
      (d) => d.kind === 'audiooutput' && d.deviceId && d.deviceId !== 'communications'
    );

    const hasStereoTwin = rawOutputs.some(
      (d) => d.label && /headphones|stereo|tai nghe/i.test(d.label) && !HANDS_FREE_REGEX.test(d.label)
    );

    const result = [];
    rawOutputs.forEach((d, idx) => {
      const label =
        d.label ||
        (d.deviceId === 'default'
          ? 'Loa mặc định của Windows'
          : `Cổng âm thanh #${idx + 1} (Bấm Quét để hiện tên)`);
      const isHandsFree = HANDS_FREE_REGEX.test(label);
      // Hide Bluetooth Hands-Free AG Audio telephony profile when Stereo Headphones exist so it never causes static!
      if (isHandsFree && hasStereoTwin) {
        return;
      }
      result.push({
        deviceId: d.deviceId,
        label,
        isHandsFree,
        disabled: isHandsFree
      });
    });

    return result;
  }

  async resolveTargetSinkId(sinkId = '', sinkLabelHint = '') {
    let wantedId = String(sinkId || '').trim();
    const wantedLabel = String(sinkLabelHint || '').trim();

    if (wantedId === 'default' || wantedId === 'communications') {
      wantedId = '';
    }
    if (!wantedId && !wantedLabel) {
      return '';
    }

    const outputs = await this.listOutputDevices({ requestPermission: false });
    if (outputs.length === 0) {
      return wantedId;
    }

    // 1. Exact non-Hands-Free deviceId match
    if (wantedId) {
      const exact = outputs.find((o) => o.deviceId === wantedId && !o.isHandsFree);
      if (exact) {
        return exact.deviceId === 'default' ? '' : exact.deviceId;
      }
    }

    // 2. If saved label or device was Hands-Free / mismatched ID across tabs, prefer Stereo Headphone / matching label!
    if (wantedLabel) {
      const cleanHint = wantedLabel
        .replace(/hands-free|ag audio|headset/gi, '')
        .replace(/[()[\]]/g, ' ')
        .trim()
        .toLowerCase();
      const firstToken = cleanHint.split(/\s+/).filter((w) => w.length >= 3)[0] || cleanHint;

      const byFullHint = outputs.find(
        (o) => !o.isHandsFree && o.label && o.label.toLowerCase().includes(wantedLabel.toLowerCase())
      );
      if (byFullHint) {
        return byFullHint.deviceId === 'default' ? '' : byFullHint.deviceId;
      }

      if (firstToken) {
        const byBrandStereo = outputs.find(
          (o) => !o.isHandsFree && o.label && o.label.toLowerCase().includes(firstToken)
        );
        if (byBrandStereo) {
          return byBrandStereo.deviceId === 'default' ? '' : byBrandStereo.deviceId;
        }
      }
    }

    return '';
  }

  async rebuildAudioContextForSink(targetId) {
    const wasRunning = this.unlocked || (this.ctx && this.ctx.state === 'running');
    const wasOrganLooping = Boolean(this.organTimer);
    if (wasOrganLooping) {
      this.stopOrganLoop();
    }

    if (this.ctx) {
      const oldCtx = this.ctx;
      this.ctx = null;
      this.masterMusicGain = null;
      this.masterSfxGain = null;
      this.reverbNode = null;
      this.organFilter = null;
      this.sfxBus = null;
      try {
        await oldCtx.close();
      } catch (_e) {}
    }

    this.resolvedSinkId = targetId;
    if (!wasRunning) return;

    // Brief 80ms settle pause so Windows WASAPI cleanly binds the new headphone/cable endpoint
    await new Promise((r) => setTimeout(r, 80));
    this.initContext();
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    if (wasOrganLooping && !this.inHolyMass && this.musicEnabled && !this.localMuted && this.musicMode === 'organ_synth') {
      this.startOrganLoop();
    }
  }

  async setOutputDevice(sinkId = '', sinkLabelHint = '', { forceRebuildCtx = false } = {}) {
    this.sinkId = String(sinkId || '');
    this.sinkLabelHint = String(sinkLabelHint || '');
    this.ensureMediaElements();

    const runSwitch = async () => {
      const targetId = await this.resolveTargetSinkId(this.sinkId, this.sinkLabelHint);
      const sinkChanged = targetId !== this.resolvedSinkId;
      this.resolvedSinkId = targetId;

      // 1. Route all HTML5 Media streams (Hymns, Mass Choir, Neural TTS, Private Confessional Voice, Outdoor Noel, Church Bells) via native Media Foundation setSinkId
      await Promise.all([
        this.applySinkToMediaElement(this.hymnAudioEl, targetId),
        this.applySinkToMediaElement(this.massHymnAudioEl, targetId),
        this.applySinkToMediaElement(this.ttsAudioEl, targetId),
        this.applySinkToMediaElement(this.confessAudioEl, targetId),
        this.applySinkToMediaElement(this.noelAudioEl, targetId),
        this.applySinkToMediaElement(this.bellAudioEl, targetId)
      ]);

      // 2. Rebuild WebAudio SFX/Organ AudioContext natively at the target device's hardware sampleRate
      if (this.ctx && (sinkChanged || forceRebuildCtx || this.activeCtxSinkId !== targetId)) {
        await this.rebuildAudioContextForSink(targetId);
      }

      return { ok: true, sinkId: targetId };
    };

    // Serialize device switches so rapid clicks never race two AudioContexts
    const prev = this._switchingSinkPromise || Promise.resolve();
    const next = prev.then(runSwitch, runSwitch);
    this._switchingSinkPromise = next;
    return next;
  }

  async unlock() {
    this.ensureMediaElements();
    // Initialize and resume WebAudio synchronously inside the direct user-gesture stack first!
    this.initContext();
    const ctxResumePromise =
      this.ctx && this.ctx.state !== 'running'
        ? this.ctx.resume().catch(() => {})
        : Promise.resolve();

    if (this.sinkId || this.sinkLabelHint) {
      this.resolvedSinkId = await this.resolveTargetSinkId(this.sinkId, this.sinkLabelHint);
      await Promise.all([
        this.applySinkToMediaElement(this.hymnAudioEl, this.resolvedSinkId),
        this.applySinkToMediaElement(this.massHymnAudioEl, this.resolvedSinkId),
        this.applySinkToMediaElement(this.ttsAudioEl, this.resolvedSinkId),
        this.applySinkToMediaElement(this.confessAudioEl, this.resolvedSinkId),
        this.applySinkToMediaElement(this.noelAudioEl, this.resolvedSinkId),
        this.applySinkToMediaElement(this.bellAudioEl, this.resolvedSinkId)
      ]);
    }

    await ctxResumePromise;
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;

    if (this.pendingBellTrack && !this.localMuted) {
      const pending = this.pendingBellTrack;
      this.pendingBellTrack = null;
      const elapsedSec = Math.max(0, (Date.now() - pending.startedAtMs) / 1000);
      if (elapsedSec < (pending.durationSec || 20) - 1.5) {
        this.playCathedralBellAudioFile(pending.mode, {
          durationSec: (pending.durationSec || 20) - elapsedSec,
          offsetSec: elapsedSec,
          volumeScale: pending.volumeScale || 1.0
        });
      }
    }

    if (this.inCourtyard) {
      this.stopAllMusic();
      if (this.musicEnabled && !this.localMuted) {
        this.startNoelMusic();
      }
    } else if (this.inHolyMass) {
      this.stopAllMusic();
      this.resumeHolyMassAudioIfNeeded();
    } else if (this.musicEnabled && !this.localMuted) {
      this.startActiveMusic();
    }

    if (!this.localMuted && !this.inCourtyard && this.speechQueue.length > 0 && !this.isSpeaking) {
      this.processNextSpeech();
    }
    return this.unlocked;
  }

  getCurrentNoelTrack() {
    if (!Array.isArray(this.noelPlaylist) || this.noelPlaylist.length === 0) return null;
    const idx = ((this.noelTrackIndex % this.noelPlaylist.length) + this.noelPlaylist.length) % this.noelPlaylist.length;
    return this.noelPlaylist[idx] || this.noelPlaylist[0];
  }

  playNoelTrackByIndex(index = 0, { fadeInMs = 520, restart = false } = {}) {
    this.ensureMediaElements();
    if (!this.noelAudioEl || !Array.isArray(this.noelPlaylist) || this.noelPlaylist.length === 0) return;

    const normIdx = ((Math.floor(Number(index) || 0) % this.noelPlaylist.length) + this.noelPlaylist.length) % this.noelPlaylist.length;
    this.noelTrackIndex = normIdx;
    const track = this.noelPlaylist[normIdx];
    if (!track) return;

    if (typeof this.onNoelTrackChanged === 'function') {
      try {
        this.onNoelTrackChanged(track);
      } catch (_e) {}
    }

    const currentAttr = this.noelAudioEl.getAttribute('data-noel-track');
    const targetSrc = track.url || `/music/noel/${encodeURIComponent(track.filename)}`;
    const trackChanged = currentAttr !== track.filename || !this.noelAudioEl.src;

    if (trackChanged || restart) {
      this.noelAudioEl.setAttribute('data-noel-track', track.filename);
      this.noelAudioEl.src = targetSrc;
      try {
        this.noelAudioEl.currentTime = 0;
      } catch (_e) {}
    }

    this.noelAudioEl.muted = Boolean(this.localMuted);
    if (this.inCourtyard && this.unlocked && this.musicEnabled && !this.localMuted) {
      const targetVol = this.getTargetNoelVolume();
      if (fadeInMs > 40 && (this.noelAudioEl.paused || trackChanged)) {
        this.cancelMediaRamp(this.noelAudioEl);
        this.noelAudioEl.volume = 0;
        this.noelAudioEl.play().catch(() => {
          try {
            this.noelAudioEl.load();
            this.noelAudioEl.play().catch(() => {});
          } catch (_e) {}
        });
        this.rampMediaVolume(this.noelAudioEl, targetVol, fadeInMs);
      } else {
        this.noelAudioEl.play().catch(() => {});
        this.rampMediaVolume(this.noelAudioEl, targetVol, 220);
      }
    }
  }

  nextNoelTrack() {
    if (!Array.isArray(this.noelPlaylist) || this.noelPlaylist.length === 0) return;
    this.noelTrackIndex = (this.noelTrackIndex + 1) % this.noelPlaylist.length;
    this.playNoelTrackByIndex(this.noelTrackIndex, { fadeInMs: 420, restart: true });
  }

  startNoelMusic({ fadeInMs = 520 } = {}) {
    this.ensureMediaElements();
    if (!this.inCourtyard || !this.unlocked || !this.musicEnabled || this.localMuted) return;
    this.playNoelTrackByIndex(this.noelTrackIndex, { fadeInMs, restart: false });
  }

  stopNoelMusic({ fadeOutMs = 420 } = {}) {
    if (!this.noelAudioEl) return;
    if (fadeOutMs <= 30 || this.noelAudioEl.paused) {
      this.cancelMediaRamp(this.noelAudioEl);
      this.noelAudioEl.volume = 0;
      if (!this.noelAudioEl.paused) {
        this.noelAudioEl.pause();
      }
      return;
    }
    this.rampMediaVolume(this.noelAudioEl, 0, fadeOutMs, () => {
      if (!this.inCourtyard && this.noelAudioEl && !this.noelAudioEl.paused) {
        this.noelAudioEl.pause();
      }
    });
  }

  setInCourtyard(inCourtyard) {
    const next = Boolean(inCourtyard);
    if (this.inCourtyard === next) return;
    this.inCourtyard = next;
    this.ensureMediaElements();

    if (next) {
      // Stepping OUTSIDE into the Courtyard / Hang Đá Bêlem:
      // 1) Fade out & pause indoor Cathedral hymn + organ synth
      this.stopOrganLoop();
      if (this.ctx && this.masterMusicGain) {
        const now = this.ctx.currentTime;
        this.masterMusicGain.gain.cancelScheduledValues(now);
        this.masterMusicGain.gain.setValueAtTime(this.masterMusicGain.gain.value, now);
        this.masterMusicGain.gain.setTargetAtTime(0, now, 0.16);
      }
      if (this.hymnAudioEl) {
        this.rampMediaVolume(this.hymnAudioEl, 0, 420, () => {
          if (this.inCourtyard && this.hymnAudioEl && !this.hymnAudioEl.paused) {
            this.hymnAudioEl.pause();
          }
        });
      }
      // 2) Silence Holy Mass hymn & liturgical speech while outside (keep Mass timeline running silently)
      if (this.massHymnAudioEl) {
        this.rampMediaVolume(this.massHymnAudioEl, 0, 420);
      }
      if (this.ttsAudioEl) {
        this.ttsAudioEl.volume = 0;
      }
      if (!this.inConfessionalBooth && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch (_e) {}
      }
      // 3) Fade in the Outdoor Noel Christmas Playlist!
      if (this.unlocked && this.musicEnabled && !this.localMuted) {
        this.startNoelMusic({ fadeInMs: 560 });
      }
    } else {
      // Stepping BACK INSIDE the Cathedral:
      // 1) Fade out & pause Outdoor Noel playlist
      this.stopNoelMusic({ fadeOutMs: 440 });
      // 2) Restore indoor Cathedral music OR Holy Mass audio
      if (this.ttsAudioEl) {
        this.ttsAudioEl.muted = Boolean(this.localMuted);
        this.ttsAudioEl.volume = this.getTargetTtsVolume();
      }
      if (this.inHolyMass) {
        if (this.unlocked && !this.localMuted) {
          this.resumeHolyMassAudioIfNeeded();
        }
      } else if (this.unlocked && this.musicEnabled && !this.localMuted) {
        this.startActiveMusic();
      }
    }
  }

  resumeHolyMassAudioIfNeeded() {
    if (!this.unlocked || !this.inHolyMass) return;

    // 1. Resume or start active Holy Mass Choir Hymn at its live elapsed timestamp
    if (!this.localMuted && this.musicVolume > 0) {
      if (this.activeMassHymnKey && this.massHymnAudioEl && !this.massHymnAudioEl.paused) {
        this.massHymnAudioEl.muted = false;
        this.rampMediaVolume(this.massHymnAudioEl, this.getTargetMassHymnVolume(), 220);
      } else if (this.activeMassHymnBaseSpec && this.activeMassHymnBaseSpec.filename) {
        const baseSpec = this.activeMassHymnBaseSpec;
        const baseSeek = Number(baseSpec.seekSec) || 0;
        const baseSingDur = Number(baseSpec.singDurationSec) || 46;
        const offsetSec =
          this.massStepStartedAtLocal > 0
            ? Math.max(0, (Date.now() - this.massStepStartedAtLocal) / 1000)
            : 0;
        const remainingSingSec = baseSingDur - (offsetSec > 1.5 ? offsetSec : 0);
        if (remainingSingSec > 3.5) {
          const liveHymnSpec = {
            ...baseSpec,
            seekSec: baseSeek + (offsetSec > 1.5 ? offsetSec : 0),
            remainingSingSec: Math.max(5, remainingSingSec),
            stepKey: `${baseSpec.stepIndex}_${baseSpec.slot}_${baseSpec.filename}`
          };
          this.pendingMassHymn = liveHymnSpec;
          this.playMassLiturgicalHymn(liveHymnSpec);
        }
      } else if (this.pendingMassHymn) {
        this.playMassLiturgicalHymn(this.pendingMassHymn);
      }
    }

    // 2. Resume or start active Holy Mass Liturgical Dialogue (even if hymn is also present!)
    if (this.ttsAudioEl) {
      this.ttsAudioEl.muted = Boolean(this.localMuted);
      this.ttsAudioEl.volume = this.getTargetTtsVolume();
    }

    if (this.pendingLiturgicalBundle) {
      const pending = this.pendingLiturgicalBundle;
      this.pendingLiturgicalBundle = null;
      if (this.ttsEnabled && !this.isLiturgicalLoopRunning && !pending.completed) {
        const elapsedMs = Math.max(0, Date.now() - (pending.enqueuedAt || Date.now()));
        const estTurnIdx = Math.min(
          pending.turns.length - 1,
          Math.max(pending.nextTurnIndex || 0, Math.floor(elapsedMs / 4800))
        );
        const token = ++this.liturgicalSessionToken;
        this.runLiturgicalDialogueSequence(token, pending.turns, {
          ...pending.options,
          postHymnDelayMs: elapsedMs > 1200 ? 120 : pending.options.postHymnDelayMs,
          startIndex: estTurnIdx,
          bundleRef: pending
        });
      }
      return;
    }

    if (
      this.ttsEnabled &&
      !this.localMuted &&
      this.currentLiturgicalBundle &&
      !this.currentLiturgicalBundle.completed &&
      !this.isLiturgicalLoopRunning
    ) {
      const cur = this.currentLiturgicalBundle;
      const elapsedMs = Math.max(0, Date.now() - (cur.enqueuedAt || Date.now()));
      const estTurnIdx = Math.min(
        cur.turns.length - 1,
        Math.max(cur.nextTurnIndex || 0, Math.floor(elapsedMs / 4800))
      );
      const token = ++this.liturgicalSessionToken;
      this.runLiturgicalDialogueSequence(token, cur.turns, {
        ...cur.options,
        postHymnDelayMs: 120,
        startIndex: estTurnIdx,
        bundleRef: cur
      });
    }
  }

  setPlaylist(tracks = []) {
    this.playlist = Array.isArray(tracks) ? tracks : [];
    if (this.playlist.length > 0 && !this.currentTrackFile) {
      this.currentTrackIndex = 0;
      this.currentTrackFile = this.playlist[0].filename;
    } else if (this.currentTrackFile) {
      const idx = this.playlist.findIndex((t) => t.filename === this.currentTrackFile);
      if (idx !== -1) this.currentTrackIndex = idx;
    }
    if (!this.inCourtyard && !this.inHolyMass && this.unlocked && this.musicEnabled && !this.localMuted && this.musicMode === 'playlist') {
      if (this.hymnAudioEl && this.hymnAudioEl.paused) {
        this.startActiveMusic();
      }
    }
  }

  startActiveMusic() {
    this.ensureMediaElements();
    if (!this.unlocked || !this.musicEnabled || this.localMuted || this.inHolyMass || this.inCourtyard) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.musicMode === 'playlist' && this.playlist.length > 0) {
      this.stopOrganLoop();
      if (!this.currentTrackFile) {
        this.currentTrackIndex = 0;
        this.currentTrackFile = this.playlist[0].filename;
      }
      this.cancelMediaRamp(this.hymnAudioEl);
      this.hymnAudioEl.muted = false;
      this.hymnAudioEl.volume = this.getTargetBgHymnVolume();
      this.playTrackByFile(this.currentTrackFile, false);
    } else {
      if (this.hymnAudioEl && !this.hymnAudioEl.paused) {
        this.hymnAudioEl.pause();
      }
      if (this.ctx && this.masterMusicGain) {
        const now = this.ctx.currentTime;
        const curVal = this.masterMusicGain.gain.value;
        this.masterMusicGain.gain.cancelScheduledValues(now);
        this.masterMusicGain.gain.setValueAtTime(curVal, now);
        this.masterMusicGain.gain.setTargetAtTime(this.getTargetBgHymnVolume(), now, 0.18);
      }
      this.startOrganLoop();
    }
  }

  stopAllMusic() {
    this.stopOrganLoop();
    if (this.hymnAudioEl) {
      this.cancelMediaRamp(this.hymnAudioEl);
      if (!this.hymnAudioEl.paused) {
        this.hymnAudioEl.pause();
      }
    }
  }

  playMassLiturgicalHymn(hymnSpec = {}) {
    if (!hymnSpec || !hymnSpec.filename) return;
    this.ensureMediaElements();
    if (!this.massHymnAudioEl) return;

    if (this.massHymnPauseTimer) {
      clearTimeout(this.massHymnPauseTimer);
      this.massHymnPauseTimer = null;
    }
    if (this.massHymnPhraseEndTimer) {
      clearTimeout(this.massHymnPhraseEndTimer);
      this.massHymnPhraseEndTimer = null;
    }

    const stepKey = hymnSpec.stepKey || `${hymnSpec.slot}_${hymnSpec.filename}`;
    const alreadyPlayingSameStep =
      this.activeMassHymnKey === stepKey && !this.massHymnAudioEl.paused;

    this.activeMassHymnKey = stepKey;
    this.massHymnAudioEl.muted = Boolean(this.localMuted);
    const fadeOutSec = Math.max(1.2, Number(hymnSpec.fadeOutSec) || 2.2);
    const remainingSingSec = Math.max(5, Number(hymnSpec.remainingSingSec) || Number(hymnSpec.singDurationSec) || 46);

    const schedulePhraseEndFade = () => {
      if (this.massHymnPhraseEndTimer) {
        clearTimeout(this.massHymnPhraseEndTimer);
      }
      this.massHymnPhraseEndTimer = setTimeout(() => {
        if (this.activeMassHymnKey === stepKey) {
          this.stopMassLiturgicalHymn(fadeOutSec);
        }
      }, Math.round(remainingSingSec * 1000));
    };

    if (!alreadyPlayingSameStep) {
      const targetSrc = `/music/${encodeURIComponent(hymnSpec.filename)}`;
      const currentAttr = this.massHymnAudioEl.getAttribute('data-mass-track');
      const seekSec = Math.max(0, Number(hymnSpec.seekSec) || 0);

      this.cancelMediaRamp(this.massHymnAudioEl);
      this.massHymnAudioEl.volume = 0;

      if (currentAttr !== hymnSpec.filename) {
        this.massHymnAudioEl.setAttribute('data-mass-track', hymnSpec.filename);
        this.massHymnAudioEl.src = targetSrc;
      }

      const startFromSeek = () => {
        if (this.activeMassHymnKey !== stepKey || !this.inHolyMass) return;
        try {
          const dur = this.massHymnAudioEl.duration;
          if (Number.isFinite(dur) && dur > 6) {
            this.massHymnAudioEl.currentTime = seekSec < dur - 5 ? seekSec : 0;
          } else if (seekSec > 0) {
            this.massHymnAudioEl.currentTime = seekSec;
          } else {
            this.massHymnAudioEl.currentTime = 0;
          }
        } catch (_e) {}

        if (this.unlocked) {
          this.massHymnAudioEl.muted = Boolean(this.localMuted);
          this.massHymnAudioEl.play().catch(() => {});
          this.rampMediaVolume(this.massHymnAudioEl, this.getTargetMassHymnVolume(), 550);
          schedulePhraseEndFade();
        }
      };

      if (this.massHymnAudioEl.readyState >= 1 && currentAttr === hymnSpec.filename) {
        startFromSeek();
      } else {
        this.massHymnAudioEl.addEventListener('loadedmetadata', startFromSeek, { once: true });
        this.massHymnAudioEl.load();
      }
    } else if (this.unlocked) {
      this.massHymnAudioEl.muted = Boolean(this.localMuted);
      this.rampMediaVolume(this.massHymnAudioEl, this.getTargetMassHymnVolume(), 350);
    }
  }

  stopMassLiturgicalHymn(fadeSec = 1.8) {
    this.activeMassHymnKey = '';
    if (this.massHymnPhraseEndTimer) {
      clearTimeout(this.massHymnPhraseEndTimer);
      this.massHymnPhraseEndTimer = null;
    }
    if (!this.massHymnAudioEl) return;

    if (this.massHymnPauseTimer) {
      clearTimeout(this.massHymnPauseTimer);
      this.massHymnPauseTimer = null;
    }

    const fadeMs = Math.max(180, Math.round(fadeSec * 1000));
    this.rampMediaVolume(this.massHymnAudioEl, 0, fadeMs, () => {
      if (!this.activeMassHymnKey && this.massHymnAudioEl && !this.massHymnAudioEl.paused) {
        this.massHymnAudioEl.pause();
      }
    });
  }

  syncHolyMassAudio(massState = {}, { elapsedStepSec = 0 } = {}) {
    const isActive = Boolean(massState && massState.active);
    if (massState && massState.priestVoiceStyle) {
      this.priestVoiceStyle = massState.priestVoiceStyle;
    }

    if (!isActive) {
      const wasInMass = this.inHolyMass;
      this.inHolyMass = false;
      this.activeMassHymnBaseSpec = null;
      this.massStepStartedAtLocal = 0;
      this.pendingMassHymn = null;
      this.pendingLiturgicalBundle = null;
      this.currentLiturgicalBundle = null;
      this.stopMassLiturgicalHymn(1.4);

      if (wasInMass) {
        const canPlayBg = this.musicEnabled && !this.localMuted;
        if (this.hymnAudioEl) {
          this.hymnAudioEl.muted = Boolean(this.localMuted);
          this.rampMediaVolume(this.hymnAudioEl, canPlayBg ? this.getTargetBgHymnVolume() : 0, 400);
        }
        if (this.ctx && this.masterMusicGain) {
          const now = this.ctx.currentTime;
          const curVal = this.masterMusicGain.gain.value;
          const organVol = canPlayBg && this.musicMode === 'organ_synth' ? this.getTargetBgHymnVolume() : 0;
          this.masterMusicGain.gain.cancelScheduledValues(now);
          this.masterMusicGain.gain.setValueAtTime(curVal, now);
          this.masterMusicGain.gain.setTargetAtTime(organVol, now, 0.3);
        }
        if (this.unlocked && canPlayBg) {
          this.startActiveMusic();
        }
      }
      return;
    }

    // Active Holy Mass: turn OFF general background music & clear any pending gift TTS!
    this.inHolyMass = true;
    const offsetSec = Math.max(0, Number(elapsedStepSec) || 0);
    this.massStepStartedAtLocal = Date.now() - Math.round(offsetSec * 1000);
    this.clearNonPrioritySpeech();
    if (this.ctx && this.masterMusicGain) {
      const now = this.ctx.currentTime;
      const curVal = this.masterMusicGain.gain.value;
      this.masterMusicGain.gain.cancelScheduledValues(now);
      this.masterMusicGain.gain.setValueAtTime(curVal, now);
      this.masterMusicGain.gain.setTargetAtTime(0, now, 0.16);
    }
    this.stopAllMusic();

    if (massState.massHymn && massState.massHymn.filename) {
      this.activeMassHymnBaseSpec = {
        ...massState.massHymn,
        stepIndex: massState.stepIndex
      };
      const baseSeek = Number(massState.massHymn.seekSec) || 0;
      const baseSingDur = Number(massState.massHymn.singDurationSec) || 46;
      const hymnSpec = {
        ...massState.massHymn,
        seekSec: baseSeek + (offsetSec > 1.5 ? offsetSec : 0),
        remainingSingSec: Math.max(5, baseSingDur - (offsetSec > 1.5 ? offsetSec : 0)),
        stepKey: `${massState.stepIndex}_${massState.massHymn.slot}_${massState.massHymn.filename}`
      };
      this.pendingMassHymn = hymnSpec;
      if (this.unlocked) {
        this.playMassLiturgicalHymn(hymnSpec);
      }
    } else {
      this.activeMassHymnBaseSpec = null;
      this.pendingMassHymn = null;
      this.stopMassLiturgicalHymn(1.6);
    }
  }

  isGentleInstrumentalTrack(filename = '') {
    const f = String(filename || '').trim().toLowerCase();
    return (
      f === '01-ave-maria-hoa-tau.mp3' ||
      f === '04-amazing-grace-dan-organ.ogg' ||
      f === '06-banh-thien-than-panis-angelicus.ogg'
    );
  }

  playTrackByFile(filename, forceRestart = true) {
    this.ensureMediaElements();
    const safeFilename = this.isGentleInstrumentalTrack(filename)
      ? filename
      : '01-ave-maria-hoa-tau.mp3';
    let track = null;
    if (this.playlist.length > 0) {
      let idx = this.playlist.findIndex((t) => t.filename === safeFilename);
      if (idx === -1) {
        idx = this.playlist.findIndex((t) => this.isGentleInstrumentalTrack(t.filename));
      }
      if (idx !== -1) {
        this.currentTrackIndex = idx;
        track = this.playlist[idx];
      }
    }
    if (!track) {
      track = {
        filename: '01-ave-maria-hoa-tau.mp3',
        title: 'Ave Maria Hòa Tấu Thánh Đường (Nhạc nền nhẹ nhàng)'
      };
    }
    this.currentTrackFile = track.filename;

    if (typeof this.onTrackChanged === 'function') {
      this.onTrackChanged(track);
    }

    if (!this.hymnAudioEl) return;
    const targetSrc = `/music/${encodeURIComponent(track.filename)}`;
    const currentAttr = this.hymnAudioEl.getAttribute('data-track');

    if (currentAttr !== track.filename || forceRestart || !this.hymnAudioEl.src) {
      this.hymnAudioEl.setAttribute('data-track', track.filename);
      this.hymnAudioEl.src = targetSrc;
      this.hymnAudioEl.currentTime = 0;
    }

    this.cancelMediaRamp(this.hymnAudioEl);
    this.hymnAudioEl.muted = Boolean(this.localMuted);
    this.hymnAudioEl.volume = this.getTargetBgHymnVolume();
    if (!this.inCourtyard && !this.inHolyMass && !this.localMuted && this.unlocked && this.musicEnabled && this.musicMode === 'playlist') {
      this.hymnAudioEl.play().catch(() => {
        // Recover cleanly if a paused HTML5 media pipeline ever stalled
        try {
          this.hymnAudioEl.load();
          this.hymnAudioEl.play().catch(() => {});
        } catch (_e) {}
      });
    }
  }

  nextTrack() {
    if (!this.playlist.length) return;
    if (this.musicShuffle && this.playlist.length > 1) {
      let nextIdx = this.currentTrackIndex;
      while (nextIdx === this.currentTrackIndex) {
        nextIdx = Math.floor(Math.random() * this.playlist.length);
      }
      this.currentTrackIndex = nextIdx;
    } else {
      this.currentTrackIndex = (this.currentTrackIndex + 1) % this.playlist.length;
    }
    this.playTrackByFile(this.playlist[this.currentTrackIndex].filename, true);
  }

  applySettings(settings = {}) {
    this.ensureMediaElements();
    const prevLocalMuted = this.localMuted;
    const prevTtsEnabled = this.ttsEnabled;
    const prevMusicEnabled = this.musicEnabled;
    if (settings.localMuted !== undefined) this.localMuted = Boolean(settings.localMuted);
    if (settings.localMasterVolume !== undefined) {
      this.localMasterVolume = this.clampVol(settings.localMasterVolume);
    }
    if (settings.musicEnabled !== undefined) this.musicEnabled = Boolean(settings.musicEnabled);
    if (settings.sfxEnabled !== undefined) this.sfxEnabled = Boolean(settings.sfxEnabled);
    if (settings.ttsEnabled !== undefined) this.ttsEnabled = Boolean(settings.ttsEnabled);
    if (settings.musicVolume !== undefined) this.musicVolume = Number(settings.musicVolume);
    if (settings.sfxVolume !== undefined) this.sfxVolume = Number(settings.sfxVolume);
    if (settings.ttsVolume !== undefined) this.ttsVolume = Number(settings.ttsVolume);
    if (settings.musicShuffle !== undefined) this.musicShuffle = Boolean(settings.musicShuffle);
    if (settings.massPriestVoiceStyle) this.priestVoiceStyle = String(settings.massPriestVoiceStyle);

    const prevMode = this.musicMode;
    if (settings.musicMode !== undefined) this.musicMode = settings.musicMode;

    // Wake suspended WebAudio context immediately inside user-gesture unmute
    if (!this.localMuted && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const trackChanged = Boolean(
      settings.currentTrackFile && settings.currentTrackFile !== this.currentTrackFile
    );
    if (trackChanged) {
      this.currentTrackFile = settings.currentTrackFile;
    }

    // 1. Sync HTML5 Media element mute & volume states immediately on this browser tab ONLY
    if (this.hymnAudioEl) {
      this.hymnAudioEl.muted = Boolean(this.localMuted);
      if (this.inCourtyard || this.inHolyMass || !this.musicEnabled || this.localMuted) {
        this.cancelMediaRamp(this.hymnAudioEl);
        this.hymnAudioEl.volume = 0;
      } else if (!this.hymnAudioEl.paused && !trackChanged && prevLocalMuted === this.localMuted) {
        this.rampMediaVolume(this.hymnAudioEl, this.getTargetBgHymnVolume(), 180);
      } else {
        this.cancelMediaRamp(this.hymnAudioEl);
        this.hymnAudioEl.volume = this.getTargetBgHymnVolume();
      }
    }
    if (this.massHymnAudioEl) {
      this.massHymnAudioEl.muted = Boolean(this.localMuted);
      if (this.inCourtyard || this.localMuted) {
        this.cancelMediaRamp(this.massHymnAudioEl);
        this.massHymnAudioEl.volume = 0;
      } else if (this.activeMassHymnKey && !this.massHymnAudioEl.paused) {
        this.rampMediaVolume(this.massHymnAudioEl, this.getTargetMassHymnVolume(), 200);
      }
    }
    if (this.ttsAudioEl) {
      this.ttsAudioEl.muted = Boolean(this.localMuted);
      this.ttsAudioEl.volume = this.getTargetTtsVolume();
    }
    if (this.confessAudioEl) {
      this.confessAudioEl.muted = Boolean(this.localMuted);
      this.confessAudioEl.volume = this.getTargetConfessionalVoiceVolume();
    }
    if (this.noelAudioEl) {
      this.noelAudioEl.muted = Boolean(this.localMuted);
      if (!this.inCourtyard || !this.musicEnabled || this.localMuted) {
        this.cancelMediaRamp(this.noelAudioEl);
        this.noelAudioEl.volume = 0;
      } else if (!this.noelAudioEl.paused) {
        this.rampMediaVolume(this.noelAudioEl, this.getTargetNoelVolume(), 180);
      } else {
        this.cancelMediaRamp(this.noelAudioEl);
        this.noelAudioEl.volume = this.getTargetNoelVolume();
      }
    }
    if (this.bellAudioEl) {
      this.bellAudioEl.muted = Boolean(this.localMuted);
      if (this.localMuted) {
        this.cancelMediaRamp(this.bellAudioEl);
        this.bellAudioEl.volume = 0;
        if (!this.bellAudioEl.paused) {
          this.bellAudioEl.pause();
        }
      } else {
        this.bellAudioEl.volume = this.getTargetBellVolume();
      }
    }

    // 2. Handle Mute -> Unmute & Unmute -> Mute transitions without killing live Holy Mass or Confessional speech!
    if (!prevLocalMuted && this.localMuted) {
      // Clear only non-Mass announcement queue; keep Holy Mass dialogue advancing silently in real time
      this.speechQueue = [];
      if (!this.inHolyMass) {
        this.stopActiveSpeechNow();
      } else if ('speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch (_e) {}
      }
      // Pause private confessional voice in-place so unmuting resumes Cha's exact sentence
      if (this.isConfessSpeaking && this.confessAudioEl && !this.confessAudioEl.paused) {
        this.confessPausedByGlobalMute = true;
        try {
          this.confessAudioEl.pause();
        } catch (_e) {}
      }
    } else if (prevLocalMuted && !this.localMuted) {
      if (this.confessPausedByGlobalMute) {
        this.confessPausedByGlobalMute = false;
        if (
          this.inConfessionalBooth &&
          this.confessionalVoiceEnabled &&
          this.isConfessSpeaking &&
          this.confessAudioEl &&
          this.confessAudioEl.paused &&
          this.confessAudioEl.src
        ) {
          this.confessAudioEl.muted = false;
          this.confessAudioEl.volume = this.getTargetConfessionalVoiceVolume();
          this.confessAudioEl.play().catch(() => {});
        }
      }
    }

    // 3. Update WebAudio Organ & Bell SFX gains cleanly with anchored AudioParam curves
    if (this.ctx && this.masterMusicGain && this.masterSfxGain) {
      const now = this.ctx.currentTime;
      const organGain =
        !this.inCourtyard && !this.inHolyMass && !this.localMuted && this.musicEnabled && this.musicMode === 'organ_synth'
          ? this.getTargetBgHymnVolume()
          : 0;
      const curMusicVal = this.masterMusicGain.gain.value;
      this.masterMusicGain.gain.cancelScheduledValues(now);
      this.masterMusicGain.gain.setValueAtTime(curMusicVal, now);
      this.masterMusicGain.gain.setTargetAtTime(organGain, now, this.localMuted ? 0.03 : 0.2);

      const targetSfxGain =
        !this.localMuted && this.sfxEnabled
          ? this.clampVol(this.sfxVolume * this.localMasterVolume)
          : 0;
      const curSfxVal = this.masterSfxGain.gain.value;
      this.masterSfxGain.gain.cancelScheduledValues(now);
      this.masterSfxGain.gain.setValueAtTime(curSfxVal, now);
      this.masterSfxGain.gain.setTargetAtTime(targetSfxGain, now, this.localMuted ? 0.03 : 0.08);
    }

    // 4. Start / Stop / Resume active soundscape (Outdoor Noel OR Holy Mass OR Background Hymns/Organ)
    if (this.unlocked) {
      if (this.inCourtyard) {
        this.stopAllMusic();
        if (!this.musicEnabled || this.localMuted) {
          this.stopNoelMusic({ fadeOutMs: 120 });
        } else if (this.noelAudioEl && this.noelAudioEl.paused) {
          this.startNoelMusic({ fadeInMs: 320 });
        }
      } else if (this.inHolyMass) {
        this.stopAllMusic();
        if (!this.localMuted && (prevLocalMuted || (!prevTtsEnabled && this.ttsEnabled) || (this.massHymnAudioEl && this.massHymnAudioEl.paused))) {
          this.resumeHolyMassAudioIfNeeded();
        }
      } else if (!this.musicEnabled || this.localMuted) {
        this.stopAllMusic();
      } else if (trackChanged && this.musicMode === 'playlist') {
        this.playTrackByFile(this.currentTrackFile, true);
      } else if (
        prevLocalMuted !== this.localMuted ||
        prevMusicEnabled !== this.musicEnabled ||
        prevMode !== this.musicMode ||
        (this.musicMode === 'playlist' && this.hymnAudioEl && this.hymnAudioEl.paused) ||
        (this.musicMode === 'organ_synth' && !this.organTimer)
      ) {
        this.startActiveMusic();
      }
    }
  }

  startOrganLoop() {
    if (this.organTimer || this.inHolyMass || this.inCourtyard) return;
    const playStep = () => {
      if (!this.ctx || !this.unlocked || !this.musicEnabled || this.localMuted || this.inHolyMass || this.inCourtyard) return;
      const chord = this.chordProgression[this.chordStep % this.chordProgression.length];
      this.chordStep++;
      this.playOrganChord(chord, 4.4);
    };
    playStep();
    this.organTimer = setInterval(playStep, 4200);
  }

  stopOrganLoop() {
    if (this.organTimer) {
      clearInterval(this.organTimer);
      this.organTimer = null;
    }
  }

  playOrganChord(midiNotes, durationSec) {
    if (!this.ctx || !this.organFilter) return;
    const now = this.ctx.currentTime;

    midiNotes.forEach((midi, idx) => {
      const freq = this.midiToFreq(midi);
      const isBass = idx === 0;

      const noteGain = this.ctx.createGain();
      const peak = isBass ? 0.095 : 0.055;
      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(peak, now + 0.95);
      noteGain.gain.setValueAtTime(peak * 0.92, now + durationSec - 1.1);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.7);

      const osc1 = this.ctx.createOscillator();
      osc1.type = isBass ? 'sine' : 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc1.detune.setValueAtTime((idx - 2) * 2.2, now);

      const osc2 = this.ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, now);
      const subGain2 = this.ctx.createGain();
      subGain2.gain.value = isBass ? 0.25 : 0.18;

      osc1.connect(noteGain);
      osc2.connect(subGain2);
      subGain2.connect(noteGain);
      noteGain.connect(this.organFilter);

      let endedCount = 0;
      const cleanupOrganNodes = () => {
        endedCount++;
        if (endedCount < 2) return;
        try {
          osc1.disconnect();
          osc2.disconnect();
          subGain2.disconnect();
          noteGain.disconnect();
        } catch (_e) {}
      };
      osc1.onended = cleanupOrganNodes;
      osc2.onended = cleanupOrganNodes;

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + durationSec + 0.8);
      osc2.stop(now + durationSec + 0.8);
    });
  }

  playCandleChime() {
    if (!this.unlocked || !this.sfxEnabled || this.localMuted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [659.25, 987.77, 1318.51]; // E5, B5, E6
    notes.forEach((freq, i) => {
      const t = now + i * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11 / (i + 1), t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);

      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch (_e) {}
      };
      osc.start(t);
      osc.stop(t + 1.45);
    });
  }

  playAltarBell() {
    if (!this.unlocked || !this.sfxEnabled || this.localMuted || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.strikeBell(587.33, now, 0.22, 2.6);        // D5
    this.strikeBell(880.0, now + 0.22, 0.18, 2.8);  // A5
  }

  playVipCathedralBells() {
    if (!this.unlocked || !this.sfxEnabled || this.localMuted || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.strikeBell(523.25, now, 0.26, 3.4);        // C5
    this.strikeBell(659.25, now + 0.2, 0.22, 3.4);  // E5
    this.strikeBell(783.99, now + 0.4, 0.24, 3.8);  // G5
    this.strikeBell(1046.5, now + 0.62, 0.20, 4.2); // C6
  }

  playSanctusConsecrationBells() {
    if (!this.unlocked || !this.sfxEnabled || this.localMuted || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (let ring = 0; ring < 3; ring++) {
      const base = now + ring * 0.85;
      this.strikeBell(1046.5, base, 0.20, 2.2);        // C6
      this.strikeBell(1318.51, base + 0.11, 0.17, 2.2); // E6
      this.strikeBell(1567.98, base + 0.22, 0.15, 2.4); // G6
    }
  }

  strikeBell(fundamental, startTime, amplitude, decaySec) {
    if (!this.ctx || !this.sfxBus) return;
    const partials = [
      { ratio: 0.5, amp: 0.35, decay: 1.15 },
      { ratio: 1.0, amp: 1.0, decay: 1.0 },
      { ratio: 1.2, amp: 0.45, decay: 0.72 },
      { ratio: 1.5, amp: 0.32, decay: 0.6 },
      { ratio: 2.0, amp: 0.5, decay: 0.5 },
      { ratio: 2.52, amp: 0.18, decay: 0.32 }
    ];

    partials.forEach((p) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamental * p.ratio, startTime);

      const dur = decaySec * p.decay;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(amplitude * p.amp, startTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch (_e) {}
      };
      osc.start(startTime);
      osc.stop(startTime + dur + 0.05);
    });
  }

  // ==========================================================================
  // REAL-LIFE CATHEDRAL BELL TOWER ENGINE (Đại Hồng Chung Tháp Chuông Điểm Giờ)
  // Uses real mastered cathedral bell recordings (/music/bells/*.mp3) played
  // through a native HTML5 Audio element (this.bellAudioEl) for 100% reliable
  // hardware playback across all audio outputs, synced with 3D swinging bells.
  // ==========================================================================
  playCathedralBellAudioFile(
    mode = 'hourly',
    { durationSec = 20, offsetSec = 0, volumeScale = 1.0 } = {}
  ) {
    this.ensureMediaElements();
    if (this.localMuted || !this.bellAudioEl) return false;

    const targetSrc =
      mode === 'midnight'
        ? '/music/bells/chuong-nha-tho-nua-dem.mp3?v=loud4'
        : mode === 'pre_mass'
          ? '/music/bells/chuong-nha-tho-rung.mp3?v=loud4'
          : mode === 'single'
            ? '/music/bells/chuong-nha-tho-mot-tieng.mp3?v=loud4'
            : '/music/bells/chuong-nha-tho-diem-gio.mp3?v=loud4';

    if (this._bellStopTimer) {
      clearTimeout(this._bellStopTimer);
      this._bellStopTimer = null;
    }

    this.isBellTowerRinging = true;

    // Immediately duck background / outdoor Noel music down to ~3% so the church bell dominates crystal-clear
    this.duckMusicForBellTowerStrike(Math.max(4000, Math.round(durationSec * 1000) + 600));

    this.cancelMediaRamp(this.bellAudioEl);
    this.bellAudioEl.muted = Boolean(this.localMuted);
    this.bellAudioEl.volume = 1.0;

    const currentAttr = this.bellAudioEl.getAttribute('data-bell-src');
    if (currentAttr !== targetSrc || !this.bellAudioEl.src) {
      this.bellAudioEl.setAttribute('data-bell-src', targetSrc);
      this.bellAudioEl.src = targetSrc;
    }

    try {
      const safeOffset = Math.max(0, Math.min(18, Number(offsetSec) || 0));
      this.bellAudioEl.currentTime = safeOffset;
    } catch (_e) {}

    const playPromise = this.bellAudioEl.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          this.pendingBellTrack = null;
          this.unlocked = true;
        })
        .catch(() => {
          // Queue for immediate playback on the next pointerdown / keydown / touchstart
          this.pendingBellTrack = {
            mode,
            startedAtMs: Date.now() - Math.round((Number(offsetSec) || 0) * 1000),
            durationSec,
            volumeScale: 1.0
          };
        });
    }

    const playMs = Math.max(2500, Math.round(durationSec * 1000));
    this._bellStopTimer = setTimeout(() => {
      this._bellStopTimer = null;
      this.stopCathedralBellAudioFile(900);
    }, playMs);

    return true;
  }

  stopCathedralBellAudioFile(fadeOutMs = 700) {
    if (this._bellStopTimer) {
      clearTimeout(this._bellStopTimer);
      this._bellStopTimer = null;
    }
    if (!this.bellAudioEl || this.bellAudioEl.paused) {
      this.restoreMusicAfterBellTower();
      return;
    }
    if (fadeOutMs <= 40) {
      this.cancelMediaRamp(this.bellAudioEl);
      this.bellAudioEl.pause();
      this.bellAudioEl.volume = this.getTargetBellVolume();
      this.restoreMusicAfterBellTower();
      return;
    }
    this.rampMediaVolume(this.bellAudioEl, 0, fadeOutMs, () => {
      if (this.bellAudioEl && !this.bellAudioEl.paused) {
        this.bellAudioEl.pause();
      }
      if (this.bellAudioEl) {
        this.bellAudioEl.volume = this.getTargetBellVolume();
      }
      this.restoreMusicAfterBellTower();
    });
  }

  restoreMusicAfterBellTower() {
    this.isBellTowerRinging = false;
    if (this._bellDuckRestoreTimer) {
      clearTimeout(this._bellDuckRestoreTimer);
      this._bellDuckRestoreTimer = null;
    }
    if (this.localMuted) return;
    if (this.inCourtyard && this.noelAudioEl && !this.noelAudioEl.paused) {
      this.rampMediaVolume(this.noelAudioEl, this.getTargetNoelVolume(), 700);
    } else if (!this.inCourtyard && !this.inHolyMass && this.hymnAudioEl && !this.hymnAudioEl.paused) {
      this.rampMediaVolume(this.hymnAudioEl, this.getTargetBgHymnVolume(), 700);
    } else if (this.inHolyMass && this.massHymnAudioEl && !this.massHymnAudioEl.paused) {
      this.rampMediaVolume(this.massHymnAudioEl, this.getTargetMassHymnVolume(), 700);
    }
  }

  playSingleTowerBellStrike(ev = {}, options = {}) {
    if (this.localMuted) return false;

    // When a full hourly or pre-mass bell MP3 peal is already ringing, do NOT interrupt it or shorten music ducking!
    if (this.isBellTowerRinging) {
      return true;
    }

    if (!this.bellAudioEl || this.bellAudioEl.paused || this.bellAudioEl.ended) {
      this.playCathedralBellAudioFile('single', {
        durationSec: 4.2,
        offsetSec: 0,
        volumeScale: 1.0
      });
    }
    return true;
  }

  duckMusicForBellTowerStrike(restoreAfterMs = 20000) {
    if (this.localMuted) return;
    if (this.noelAudioEl && !this.noelAudioEl.paused) {
      this.cancelMediaRamp(this.noelAudioEl);
      this.noelAudioEl.volume = this.getTargetNoelVolume();
    }
    if (this.hymnAudioEl && !this.hymnAudioEl.paused) {
      this.cancelMediaRamp(this.hymnAudioEl);
      this.hymnAudioEl.volume = this.getTargetBgHymnVolume();
    }
    if (this.massHymnAudioEl && !this.massHymnAudioEl.paused) {
      this.cancelMediaRamp(this.massHymnAudioEl);
      this.massHymnAudioEl.volume = this.getTargetMassHymnVolume();
    }
    if (this._bellDuckRestoreTimer) {
      clearTimeout(this._bellDuckRestoreTimer);
    }
    this._bellDuckRestoreTimer = setTimeout(() => {
      this._bellDuckRestoreTimer = null;
      this.restoreMusicAfterBellTower();
    }, Math.max(2500, Number(restoreAfterMs) || 20000));
  }

  playHourlyCathedralBellTower(hour = 12, options = {}) {
    if (this.localMuted) return false;
    return this.playCathedralBellAudioFile('hourly', {
      durationSec: options.durationSec || 20,
      offsetSec: 0,
      volumeScale: options.volumeScale || 1.0
    });
  }

  strikeTowerBell(fundamental, startTime, amplitude, decaySec, options = {}) {
    if (!this.ctx || !this.sfxBus) return;
    const isBourdonToll = Boolean(options.isBourdonToll);

    // 1. Cast-Bronze Cathedral Bell Overtones (Hum, Prime + Beating Doublet, Minor-3rd Tierce, Quint, Nominal)
    const partials = [
      { ratio: 0.5, amp: 0.68, decay: 1.35, type: 'sine' },     // Hum note (deep sub-octave)
      { ratio: 1.0, amp: 1.0, decay: 1.05, type: 'sine' },      // Prime fundamental
      { ratio: 1.0042, amp: 0.48, decay: 0.96, type: 'sine' },  // Natural bronze acoustic beating ("ngân rung")
      { ratio: 1.1892, amp: 0.62, decay: 0.82, type: 'sine' },  // Minor-third Tierce (signature church bell tone)
      { ratio: 1.498, amp: 0.44, decay: 0.68, type: 'sine' },   // Quint
      { ratio: 2.0, amp: 0.72, decay: 0.58, type: 'sine' },     // Nominal (bright strike octave)
      { ratio: 2.0036, amp: 0.32, decay: 0.50, type: 'sine' },  // Nominal shimmer doublet
      { ratio: 2.996, amp: 0.28, decay: 0.36, type: 'sine' },   // Superquint
      { ratio: 4.07, amp: 0.18, decay: 0.22, type: 'triangle' } // Sound-bow metallic ring
    ];

    partials.forEach((p) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = p.type || 'sine';
      osc.frequency.setValueAtTime(fundamental * p.ratio, startTime);

      const dur = Math.max(0.25, decaySec * p.decay);
      const peak = Math.max(0.0002, Math.min(0.95, amplitude * p.amp));
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + 0.010);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch (_e) {}
      };
      osc.start(startTime);
      osc.stop(startTime + dur + 0.05);
    });

    // 2. Bright Upper-Octave Bronze Strike Resonance so laptop & phone speakers project clearly
    if (isBourdonToll) {
      this.strikeBell(fundamental * 2.0, startTime, Math.min(0.44, amplitude * 0.55), decaySec * 0.78);
      this.strikeBell(fundamental * 1.5, startTime + 0.018, Math.min(0.34, amplitude * 0.40), decaySec * 0.68);
    } else {
      this.strikeBell(fundamental * 1.5, startTime, Math.min(0.38, amplitude * 0.48), decaySec * 0.75);
    }

    // 3. Heavy Wrought-Iron Clapper Impact Transient & Timber Yoke Thump
    const clapperClangFreqs = [fundamental * 2.52, fundamental * 3.98];
    clapperClangFreqs.forEach((cFreq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(cFreq, startTime);
      osc.frequency.exponentialRampToValueAtTime(cFreq * 0.92, startTime + 0.09);

      const cPeak = Math.max(0.0002, amplitude * (idx === 0 ? 0.28 : 0.18));
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(cPeak, startTime + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.12);

      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch (_e) {}
      };
      osc.start(startTime);
      osc.stop(startTime + 0.14);
    });

    // 4. Deep Sub-Bourdon Resonance on Hourly Tolls
    if (isBourdonToll && options.subFreq) {
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(options.subFreq, startTime);

      const subDur = decaySec * 1.18;
      const subPeak = Math.max(0.0002, amplitude * 0.48);
      subGain.gain.setValueAtTime(0.0001, startTime);
      subGain.gain.linearRampToValueAtTime(subPeak, startTime + 0.018);
      subGain.gain.exponentialRampToValueAtTime(0.0001, startTime + subDur);

      subOsc.connect(subGain);
      subGain.connect(this.sfxBus);
      subOsc.onended = () => {
        try {
          subOsc.disconnect();
          subGain.disconnect();
        } catch (_e) {}
      };
      subOsc.start(startTime);
      subOsc.stop(startTime + subDur + 0.05);
    }
  }

  playSoftCommentTick() {
    if (!this.unlocked || !this.sfxEnabled || this.localMuted || !this.ctx || !this.sfxBus) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCommentSfxAt < 350) return;
    this.lastCommentSfxAt = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch (_e) {}
    };
    osc.start(now);
    osc.stop(now + 0.16);
  }

  // ==========================================================================
  // VIETNAMESE NEURAL VOICE ENGINE (Cha Chủ Tế • Người Phục Vụ • Cộng Đoàn • Quà)
  // Plays via pure HTML5 Audio Blob URLs + native setSinkId (100% static-free!)
  // ==========================================================================
  stopActiveSpeechNow() {
    if (typeof this.activeTtsAbort === 'function') {
      const abortFn = this.activeTtsAbort;
      this.activeTtsAbort = null;
      abortFn();
    }
    if (this.ttsAudioEl) {
      try {
        this.ttsAudioEl.pause();
        this.ttsAudioEl.removeAttribute('src');
      } catch (_e) {}
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_e) {}
    }
    this.isSpeaking = false;
  }

  clearNonPrioritySpeech() {
    this.speechQueue = this.speechQueue.filter((item) => item && item.priority);
  }

  clearLiturgicalSpeech() {
    this.liturgicalSessionToken++;
    this.isLiturgicalLoopRunning = false;
    this.pendingLiturgicalBundle = null;
    this.currentLiturgicalBundle = null;
    this.speechQueue = this.speechQueue.filter((item) => !item.priority);
    this.stopActiveSpeechNow();
    if (!this.inHolyMass && this.speechQueue.length > 0 && this.unlocked && !this.localMuted) {
      this.processNextSpeech();
    }
  }

  enqueueSpeech(text, { priority = false, role = 'announcer', style = '' } = {}) {
    if (!this.ttsEnabled || this.localMuted) return;
    if (this.inHolyMass && !priority) return;

    const clean = String(text || '').trim();
    if (!clean) return;

    if (!priority && this.speechQueue.length >= 6) {
      const idx = this.speechQueue.findIndex((item) => !item.priority);
      if (idx !== -1) this.speechQueue.splice(idx, 1);
    }
    this.speechQueue.push({
      text: clean,
      role: role || 'announcer',
      style: style || this.priestVoiceStyle || 'warm_baritone',
      priority: Boolean(priority)
    });

    if (this.unlocked && !this.isSpeaking) {
      this.processNextSpeech();
    }
  }

  async fetchTtsBlob(text, role = 'announcer', style = 'warm_baritone') {
    const url =
      `/api/tts?role=${encodeURIComponent(role)}` +
      `&style=${encodeURIComponent(style || this.priestVoiceStyle || 'warm_baritone')}` +
      `&v=choir6_v1` +
      `&text=${encodeURIComponent(text)}`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    if (!blob || blob.size < 128) throw new Error('Empty TTS audio');
    return blob;
  }

  async playTtsBlob(blob) {
    this.ensureMediaElements();
    if (!this.ttsAudioEl || !blob) return false;
    if (this.resolvedSinkId) {
      await this.applySinkToMediaElement(this.ttsAudioEl, this.resolvedSinkId);
    }

    const objUrl = URL.createObjectURL(blob);
    return new Promise((resolve) => {
      let settled = false;
      const cleanup = (ok) => {
        if (settled) return;
        settled = true;
        if (this.activeTtsAbort === onAbort) {
          this.activeTtsAbort = null;
        }
        this.ttsAudioEl.removeEventListener('ended', onEnded);
        this.ttsAudioEl.removeEventListener('error', onError);
        URL.revokeObjectURL(objUrl);
        resolve(ok);
      };
      const onEnded = () => cleanup(true);
      const onError = () => cleanup(false);
      const onAbort = () => {
        try {
          this.ttsAudioEl.pause();
        } catch (_e) {}
        cleanup(true);
      };

      this.activeTtsAbort = onAbort;
      this.ttsAudioEl.addEventListener('ended', onEnded, { once: true });
      this.ttsAudioEl.addEventListener('error', onError, { once: true });
      this.ttsAudioEl.muted = Boolean(this.localMuted);
      this.ttsAudioEl.volume = this.getTargetTtsVolume();
      this.ttsAudioEl.playbackRate = 1.0;
      this.ttsAudioEl.src = objUrl;
      this.ttsAudioEl.play().catch(() => cleanup(false));
    });
  }

  enqueueLiturgicalDialogue(
    turns = [],
    {
      stepIndex = 0,
      priestStyle = '',
      postHymnDelayMs = 450,
      onTurnStart = null,
      onAllDone = null
    } = {}
  ) {
    if (!Array.isArray(turns) || turns.length === 0) {
      this.clearLiturgicalSpeech();
      return;
    }

    const validTurns = turns
      .map((t) =>
        typeof t === 'string'
          ? { role: 'priest', label: 'Cha Chủ Tế', text: t.trim() }
          : {
              role: t.role || 'priest',
              label: t.label || '',
              text: String(t.text || '').trim()
            }
      )
      .filter((t) => t.text.length > 0);

    if (validTurns.length === 0) {
      this.clearLiturgicalSpeech();
      return;
    }

    const token = ++this.liturgicalSessionToken;
    this.isLiturgicalLoopRunning = false;
    this.speechQueue = [];
    this.stopActiveSpeechNow();

    const effectivePriestStyle = priestStyle || this.priestVoiceStyle || 'warm_baritone';
    const bundle = {
      turns: validTurns,
      options: {
        stepIndex,
        priestStyle: effectivePriestStyle,
        postHymnDelayMs,
        onTurnStart,
        onAllDone
      },
      enqueuedAt: Date.now(),
      nextTurnIndex: 0,
      completed: false
    };
    this.currentLiturgicalBundle = bundle;

    if (!this.ttsEnabled) {
      return;
    }

    if (!this.unlocked) {
      this.pendingLiturgicalBundle = bundle;
      return;
    }

    this.runLiturgicalDialogueSequence(token, validTurns, {
      stepIndex,
      priestStyle: effectivePriestStyle,
      postHymnDelayMs,
      onTurnStart,
      onAllDone,
      startIndex: 0,
      bundleRef: bundle
    });
  }

  async runLiturgicalDialogueSequence(
    token,
    turns,
    { stepIndex, priestStyle, postHymnDelayMs, onTurnStart, onAllDone, startIndex = 0, bundleRef = null }
  ) {
    this.isLiturgicalLoopRunning = true;
    try {
      const firstIdx = Math.max(0, Math.min(turns.length - 1, Number(startIndex) || 0));
      const prefetched = new Array(turns.length).fill(null);
      const triggerPrefetch = (idx) => {
        if (idx < 0 || idx >= turns.length || prefetched[idx]) return;
        const t = turns[idx];
        prefetched[idx] = this.fetchTtsBlob(t.text, t.role, priestStyle).catch(() => null);
      };

      triggerPrefetch(firstIdx);
      if (firstIdx + 1 < turns.length) triggerPrefetch(firstIdx + 1);

      const initialWait = Math.max(80, Number(postHymnDelayMs) || 450);
      await new Promise((r) => setTimeout(r, initialWait));
      if (token !== this.liturgicalSessionToken || !this.inHolyMass) return;

      for (let i = firstIdx; i < turns.length; i++) {
        if (token !== this.liturgicalSessionToken || !this.inHolyMass || !this.ttsEnabled) {
          return;
        }
        if (bundleRef) {
          bundleRef.nextTurnIndex = i;
        }

        triggerPrefetch(i + 1);
        triggerPrefetch(i + 2);

        const turn = turns[i];
        if (typeof onTurnStart === 'function') {
          try {
            onTurnStart(turn, i, turns.length);
          } catch (_e) {}
        }

        this.isSpeaking = true;
        const ttsBlob = await prefetched[i];
        if (token !== this.liturgicalSessionToken || !this.inHolyMass || !this.ttsEnabled) {
          this.isSpeaking = false;
          return;
        }

        let playedOk = false;
        if (ttsBlob) {
          playedOk = await this.playTtsBlob(ttsBlob);
        }
        if (!playedOk && token === this.liturgicalSessionToken && this.inHolyMass && this.ttsEnabled) {
          if (this.localMuted || this.inCourtyard) {
            const silentCadenceMs = Math.min(4800, Math.max(1400, turn.text.split(/\s+/).length * 260));
            await new Promise((r) => setTimeout(r, silentCadenceMs));
          } else {
            await this.speakBrowserFallback(turn.text);
          }
        }

        this.isSpeaking = false;
        if (token !== this.liturgicalSessionToken || !this.inHolyMass || !this.ttsEnabled) return;

        if (bundleRef) {
          bundleRef.nextTurnIndex = i + 1;
        }

        if (i < turns.length - 1) {
          const nextRole = turns[i + 1].role;
          const pauseMs = nextRole !== turn.role ? 360 : 480;
          await new Promise((r) => setTimeout(r, pauseMs));
        }
      }

      if (bundleRef) {
        bundleRef.completed = true;
      }

      if (token === this.liturgicalSessionToken && this.inHolyMass && typeof onAllDone === 'function') {
        try {
          onAllDone({ stepIndex });
        } catch (_e) {}
      }
    } finally {
      if (token === this.liturgicalSessionToken) {
        this.isLiturgicalLoopRunning = false;
        this.isSpeaking = false;
      }
    }
  }

  enqueueLiturgicalSpeech(phrases = []) {
    this.enqueueLiturgicalDialogue(phrases);
  }

  setMusicDucking(ducked) {
    this.isDuckedForSpeech = Boolean(ducked);
    if (this.inCourtyard || this.inHolyMass || !this.musicEnabled || this.localMuted) return;
    const target = this.getTargetBgHymnVolume();
    if (this.hymnAudioEl) {
      this.rampMediaVolume(this.hymnAudioEl, target, 220);
    }
    if (this.ctx && this.masterMusicGain && this.musicMode === 'organ_synth') {
      this.masterMusicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.22);
    }
  }

  async processNextSpeech() {
    if (this.isSpeaking || this.speechQueue.length === 0) return;
    if (!this.ttsEnabled || this.localMuted || this.inCourtyard || !this.unlocked) {
      this.speechQueue.length = 0;
      return;
    }

    let nextIdx = this.speechQueue.findIndex((item) => item.priority);
    if (nextIdx === -1) nextIdx = 0;
    const entry = this.speechQueue.splice(nextIdx, 1)[0];
    if (!entry) return;

    if (this.inHolyMass && !entry.priority) {
      if (this.speechQueue.length > 0) this.processNextSpeech();
      return;
    }

    const text = typeof entry === 'string' ? entry : entry.text;
    const role = (entry && entry.role) || 'announcer';
    const style = (entry && entry.style) || this.priestVoiceStyle || 'warm_baritone';
    const isPriority = Boolean(entry && entry.priority);
    this.isSpeaking = true;

    await new Promise((r) => setTimeout(r, isPriority ? 180 : 280));
    this.setMusicDucking(true);

    try {
      const ttsBlob = await this.fetchTtsBlob(text, role, style);
      const playedOk = await this.playTtsBlob(ttsBlob);
      if (!playedOk && !this.localMuted && !this.inCourtyard) {
        await this.speakBrowserFallback(text);
      }
    } catch (_err) {
      if (!this.localMuted && !this.inCourtyard) {
        await this.speakBrowserFallback(text);
      }
    }

    this.isSpeaking = false;
    if (this.speechQueue.length > 0) {
      setTimeout(() => this.processNextSpeech(), 200);
    } else {
      this.setMusicDucking(false);
    }
  }

  speakBrowserFallback(text) {
    return new Promise((resolve) => {
      // Note: Web SpeechSynthesis always outputs to Windows default speaker, so skip fallback
      // if muted, outside in courtyard, or if user explicitly routed output to a custom silent/virtual sink!
      if (this.localMuted || (this.inCourtyard && !this.inConfessionalBooth) || !('speechSynthesis' in window) || this.resolvedSinkId) {
        resolve();
        return;
      }
      try {
        const viClean = String(text || '')
          .replace(/Giê-?su|Jesus/gi, 'Giê su')
          .replace(/Ki-?tô|Christ/gi, 'Ki tô')
          .replace(/Alleluia/gi, 'A lê lui a')
          .replace(/\bAmen\b/gi, 'A men');
        const utter = new SpeechSynthesisUtterance(viClean);
        utter.lang = 'vi-VN';
        utter.rate = 0.96;
        utter.volume = this.clampVol(this.ttsVolume * this.localMasterVolume);
        const voices = window.speechSynthesis.getVoices() || [];
        const viVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('vi'));
        if (viVoice) utter.voice = viVoice;
        const wordEstMs = Math.max(6500, text.split(/\s+/).length * 460 + 2000);
        const safetyTimer = setTimeout(resolve, wordEstMs);
        utter.onend = () => {
          clearTimeout(safetyTimer);
          resolve();
        };
        utter.onerror = () => {
          clearTimeout(safetyTimer);
          resolve();
        };
        window.speechSynthesis.speak(utter);
      } catch (_e) {
        resolve();
      }
    });
  }

  // ==========================================================================
  // PRIVATE 1-ON-1 CONFESSIONAL BOOTH VOICE (100% LOCAL TO THIS USER ONLY!)
  // ==========================================================================
  notifyConfessSpeechState() {
    if (typeof this.onConfessSpeechStateChange === 'function') {
      try {
        this.onConfessSpeechStateChange({
          speaking: Boolean(this.isConfessSpeaking),
          turnId: this.isConfessSpeaking ? this.activeConfessTurnId : null,
          enabled: Boolean(this.confessionalVoiceEnabled)
        });
      } catch (_e) {}
    }
  }

  setConfessionalVoiceEnabled(enabled) {
    this.confessionalVoiceEnabled = Boolean(enabled);
    if (!this.confessionalVoiceEnabled) {
      this.stopConfessionalSpeech();
    } else if (this.confessAudioEl) {
      this.confessAudioEl.volume = this.getTargetConfessionalVoiceVolume();
    }
    this.notifyConfessSpeechState();
  }

  setInConfessionalBooth(inBooth) {
    const next = Boolean(inBooth);
    if (this.inConfessionalBooth === next) return;
    this.inConfessionalBooth = next;
    if (!next) {
      this.stopConfessionalSpeech();
    }
    this.ensureMediaElements();
    if (this.hymnAudioEl) {
      this.rampMediaVolume(this.hymnAudioEl, this.getTargetBgHymnVolume(), 280);
    }
    if (this.massHymnAudioEl && this.activeMassHymnKey) {
      this.rampMediaVolume(this.massHymnAudioEl, this.getTargetMassHymnVolume(), 280);
    }
    if (this.ttsAudioEl) {
      this.ttsAudioEl.volume = this.getTargetTtsVolume();
    }
    if (this.ctx && this.masterMusicGain && this.musicMode === 'organ_synth') {
      const organVol = !this.inHolyMass && !this.localMuted && this.musicEnabled ? this.getTargetBgHymnVolume() : 0;
      this.masterMusicGain.gain.setTargetAtTime(organVol, this.ctx.currentTime, 0.25);
    }
  }

  stopConfessionalSpeech() {
    this.confessSpeechToken++;
    this.confessPausedByGlobalMute = false;
    const wasConfessSpeaking = this.isConfessSpeaking;
    if (typeof this.activeConfessAbort === 'function') {
      const abortFn = this.activeConfessAbort;
      this.activeConfessAbort = null;
      abortFn();
    }
    if (this.confessAudioEl) {
      try {
        this.confessAudioEl.pause();
        this.confessAudioEl.removeAttribute('src');
      } catch (_e) {}
    }
    if (wasConfessSpeaking && 'speechSynthesis' in window && !this.isSpeaking) {
      try {
        window.speechSynthesis.cancel();
      } catch (_e) {}
    }
    this.isConfessSpeaking = false;
    this.activeConfessTurnId = null;
    this.notifyConfessSpeechState();
  }

  async fetchPrivateConfessionalTtsBlob(text, role = 'priest', style = '') {
    const resp = await fetch('/api/confessional/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        role: role || 'priest',
        style: style || this.priestVoiceStyle || 'warm_baritone'
      })
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    if (!blob || blob.size < 128) throw new Error('Empty private confessional TTS');
    return blob;
  }

  async playConfessTtsBlob(blob) {
    this.ensureMediaElements();
    if (!this.confessAudioEl || !blob) return false;
    if (this.resolvedSinkId) {
      await this.applySinkToMediaElement(this.confessAudioEl, this.resolvedSinkId);
    }

    const objUrl = URL.createObjectURL(blob);
    return new Promise((resolve) => {
      let settled = false;
      const cleanup = (ok) => {
        if (settled) return;
        settled = true;
        if (this.activeConfessAbort === onAbort) {
          this.activeConfessAbort = null;
        }
        this.confessAudioEl.removeEventListener('ended', onEnded);
        this.confessAudioEl.removeEventListener('error', onError);
        URL.revokeObjectURL(objUrl);
        resolve(ok);
      };
      const onEnded = () => cleanup(true);
      const onError = () => cleanup(false);
      const onAbort = () => {
        try {
          this.confessAudioEl.pause();
        } catch (_e) {}
        cleanup(true);
      };

      this.activeConfessAbort = onAbort;
      this.confessAudioEl.addEventListener('ended', onEnded, { once: true });
      this.confessAudioEl.addEventListener('error', onError, { once: true });
      this.confessAudioEl.muted = Boolean(this.localMuted);
      this.confessAudioEl.volume = this.getTargetConfessionalVoiceVolume();
      this.confessAudioEl.playbackRate = 1.0;
      this.confessAudioEl.src = objUrl;
      if (this.localMuted) {
        this.confessPausedByGlobalMute = true;
        return;
      }
      this.confessAudioEl.play().catch(() => cleanup(false));
    });
  }

  async speakConfessionalSequence(turns = []) {
    if (!Array.isArray(turns) || turns.length === 0) return;
    if (!this.confessionalVoiceEnabled || this.localMuted) return;

    const valid = turns
      .filter((t) => t && (t.spokenText || t.text))
      .map((t) => ({
        id: String(t.id || ''),
        text: String(t.spokenText || t.text || '').trim(),
        role: t.voiceRole || (t.sender === 'priest' ? 'priest' : 'penitent_male')
      }))
      .filter((t) => t.text.length > 0);

    if (valid.length === 0) return;

    this.stopConfessionalSpeech();
    const token = ++this.confessSpeechToken;

    if (!this.unlocked) {
      await this.unlock().catch(() => {});
    }
    if (token !== this.confessSpeechToken || !this.confessionalVoiceEnabled) {
      return;
    }

    const waitWhileGloballyMuted = async () => {
      while (
        this.localMuted &&
        token === this.confessSpeechToken &&
        this.inConfessionalBooth &&
        this.confessionalVoiceEnabled
      ) {
        await new Promise((r) => setTimeout(r, 140));
      }
    };

    const style = this.priestVoiceStyle || 'warm_baritone';
    const prefetched = valid.map((item) =>
      this.fetchPrivateConfessionalTtsBlob(item.text, item.role, style).catch(() => null)
    );

    for (let i = 0; i < valid.length; i++) {
      await waitWhileGloballyMuted();
      if (token !== this.confessSpeechToken || !this.confessionalVoiceEnabled || !this.inConfessionalBooth) {
        return;
      }
      const item = valid[i];
      this.isConfessSpeaking = true;
      this.activeConfessTurnId = item.id || null;
      this.notifyConfessSpeechState();

      const blob = await prefetched[i];
      await waitWhileGloballyMuted();
      if (token !== this.confessSpeechToken || !this.confessionalVoiceEnabled || !this.inConfessionalBooth) {
        this.isConfessSpeaking = false;
        this.activeConfessTurnId = null;
        this.notifyConfessSpeechState();
        return;
      }

      let playedOk = false;
      if (blob) {
        playedOk = await this.playConfessTtsBlob(blob);
      }
      if (
        !playedOk &&
        token === this.confessSpeechToken &&
        this.confessionalVoiceEnabled &&
        this.inConfessionalBooth &&
        !this.localMuted
      ) {
        await this.speakBrowserFallback(item.text);
      }

      if (token !== this.confessSpeechToken) return;

      if (i < valid.length - 1) {
        await new Promise((r) => setTimeout(r, 380));
      }
    }

    if (token === this.confessSpeechToken) {
      this.isConfessSpeaking = false;
      this.activeConfessTurnId = null;
      this.notifyConfessSpeechState();
    }
  }
}
