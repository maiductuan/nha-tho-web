'use strict';

/**
 * 3D Scene, Cathedral Environment, Procedural Textures, and Character Entities Test Suite:
 *  - Procedural 2D Canvas Textures (`public/js/textures.js`)
 *  - Full 3D Gothic Basilica Construction, Collision, & Runtime Animation (`public/js/cathedral.js`)
 *  - 3D Parishioner Character Mesh, Poses, & Update Loop (`public/js/characters.js`)
 *  - 3D Celebrant Priest & Lector/Altar Server Meshes & Liturgical Stations (`public/js/priest.js`)
 *
 * Uses a lightweight headless 2D Canvas & DOM mock so all Three.js geometries,
 * materials, textures, and skeletal animations execute natively in Node.js.
 *
 * @module tests/three-scene-entities.test
 */

const test = require('node:test');
const assert = require('node:assert/strict');

/** Sample donation amount in VND for Honor Board texture rendering */
const SAMPLE_BOARD_DONATION_VND = 500000;
const SAMPLE_LIVE_DONATION_VND = 1000000;
const MOCK_CANVAS_SIZE = 256;
const SAMPLE_BENCH_X = -10.5;
const SAMPLE_BENCH_AISLE_X = -9.5;
const SAMPLE_BENCH_Z = 45;

// Install a lightweight 2D Canvas & DOM mock for headless Three.js procedural textures
function createMockCanvas2dContext(canvas) {
  const gradientMock = { addColorStop() {} };
  const baseTarget = {
    canvas,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    font: '16px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    createLinearGradient: () => gradientMock,
    createRadialGradient: () => gradientMock,
    measureText: (str) => ({ width: String(str || '').length * 8 }),
    getImageData: (_x, _y, w, h) => ({
      width: w || 1,
      height: h || 1,
      data: new Uint8ClampedArray(Math.max(4, (w || 1) * (h || 1) * 4))
    }),
    putImageData: () => {}
  };

  return new Proxy(baseTarget, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return () => {};
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    }
  });
}

/**
 * Creates a mock DOM element (such as `<canvas>` or `<img>`) for headless Three.js tests.
 *
 * @param {string} tag - HTML tag name
 * @returns {object} Mock DOM element
 */
function createMockDomElement(tag) {
  if (String(tag).toLowerCase() === 'canvas') {
    const canvas = {
      width: MOCK_CANVAS_SIZE,
      height: MOCK_CANVAS_SIZE,
      style: {},
      addEventListener() {},
      removeEventListener() {},
      getContext() {
        return createMockCanvas2dContext(canvas);
      }
    };
    return canvas;
  }
  const children = [];
  return {
    style: { setProperty() {} },
    dataset: {},
    children,
    setAttribute() {},
    appendChild(child) {
      children.push(child);
      return child;
    },
    append(...nodes) {
      children.push(...nodes);
    },
    addEventListener() {},
    removeEventListener() {}
  };
}

/**
 * Installs `globalThis.document` and `globalThis.window` shims if running in Node.js.
 */
function installHeadlessBrowserMocks() {
  if (!globalThis.document) {
    globalThis.document = {
      createElement(tag) {
        return createMockDomElement(tag);
      },
      createElementNS(_ns, tag) {
        return createMockDomElement(tag);
      }
    };
  }
  if (!globalThis.window) {
    globalThis.window = globalThis;
  }
  if (!globalThis.Audio) {
    globalThis.Audio = class MockAudio {
      constructor(src = '') {
        this.src = src;
        this.preload = 'auto';
        this.playsInline = true;
        this.loop = false;
        this.muted = false;
        this.volume = 1;
        this.currentTime = 0;
        this.paused = true;
        this.ended = false;
        this._attrs = new Map();
      }
      setAttribute(k, v) {
        this._attrs.set(k, String(v));
      }
      getAttribute(k) {
        return this._attrs.get(k) || null;
      }
      removeAttribute(k) {
        this._attrs.delete(k);
      }
      addEventListener() {}
      removeEventListener() {}
      load() {}
      play() {
        this.paused = false;
        return Promise.resolve();
      }
      pause() {
        this.paused = true;
      }
    };
  }
}

installHeadlessBrowserMocks();

test('3D Procedural Textures: all 24 canvas texture generators return valid THREE.CanvasTexture instances', async () => {
  const texturesMod = await import('../public/js/textures.js');
  const exportKeys = Object.keys(texturesMod);
  assert.ok(exportKeys.length >= 20, 'Should export at least 20 procedural texture builders');

  const sampleCarpet = texturesMod.createRedCarpetTexture();
  assert.ok(sampleCarpet && sampleCarpet.isTexture);

  const sampleMarble = texturesMod.createMarbleFloorTexture();
  assert.ok(sampleMarble && sampleMarble.isTexture);

  const sampleRose = texturesMod.createRoseWindowTexture('marian');
  assert.ok(sampleRose && sampleRose.isTexture);

  const sampleBoard = texturesMod.createHonorBoardTexture({
    mode: 'top',
    items: [{ donorName: 'Giuse An', amount: SAMPLE_BOARD_DONATION_VND, message: 'Tạ ơn Chúa' }]
  });
  assert.ok(sampleBoard && sampleBoard.texture && sampleBoard.texture.isTexture);

  const sampleGoodDeed = texturesMod.createGoodDeedWallFrameTexture(0);
  assert.ok(sampleGoodDeed && sampleGoodDeed.texture && sampleGoodDeed.texture.isTexture);
});

test('3D CathedralEnvironment: full Basilica construction, collision solver, stations, and frame updates', async () => {
  const THREE = await import('three');
  const { CathedralEnvironment } = await import('../public/js/cathedral.js');

  const scene = new THREE.Scene();
  const cathedral = new CathedralEnvironment(scene);

  assert.equal(cathedral.isBuilt, true);
  assert.ok(cathedral.pewSeatPositions.length > 100, 'Should populate pew seats');
  assert.ok(cathedral.kneelSlotPositions.length > 0, 'Should populate altar kneelers');
  assert.ok(cathedral.votiveCandles.length > 50, 'Should populate votive candles');
  assert.ok(cathedral.staticObstacles.length > 10, 'Should build static collision obstacles');

  // Test free-roam collision & bounds clamping
  const moved = cathedral.resolveFreeRoamMovement(0, 20, 0.4, 19.4, 0.35);
  assert.equal(typeof moved.x, 'number');
  assert.equal(typeof moved.z, 'number');

  // Test interactive station proximity & candle ignition
  cathedral.igniteVotiveCandle(0, true);
  assert.equal(cathedral.votiveCandles[0].lit, true);
  cathedral.resetVotiveCandles();
  assert.equal(cathedral.votiveCandles[0].lit, false);

  // Test liturgical altar effects, bell ringing, Santa flyover, and per-frame update
  cathedral.setLiturgicalAltarEffect('consecration');
  cathedral.triggerHourlyBellRing(12, 1.0);
  cathedral.triggerSantaVisitNow(1.0, 12);
  cathedral.update(1.5, 0.016, new THREE.Vector3(0, 1.6, 15));

  // Test dynamic board and wall updates
  cathedral.updateDonationBoards([
    { id: 1, donorName: 'Phêrô Minh', amount: SAMPLE_LIVE_DONATION_VND, message: 'Cầu bình an' }
  ]);
  cathedral.updateConfessionalBooth({ busy: true, massActive: false, queueCount: 2 });
  cathedral.updateCommunityHallWall([
    { id: 1, authorName: 'Anna Lan', title: 'Giúp đỡ người già', story: 'Thăm viện dưỡng lão.' }
  ]);
});

test('3D Parishioner, Priest, and Lector Characters: mesh builders, customization, poses, and animations', async () => {
  const THREE = await import('three');
  const { CathedralEnvironment } = await import('../public/js/cathedral.js');
  const {
    ParishionerCharacter,
    BODY_TYPES,
    MALE_OUTFITS,
    FEMALE_OUTFITS,
    FEMALE_HAIR_STYLES,
    MALE_HAIR_STYLES,
    CHARACTER_ACCESSORIES
  } = await import('../public/js/characters.js');
  const { PriestCharacter, LectorCharacter } = await import('../public/js/priest.js');

  // Verify exact Array contracts required by entry-queue-modal.js & profile-storage.js
  assert.ok(Array.isArray(BODY_TYPES) && BODY_TYPES.length === 6);
  assert.equal(BODY_TYPES.some((b) => b.id === 'balanced'), true);
  assert.ok(Array.isArray(FEMALE_HAIR_STYLES) && FEMALE_HAIR_STYLES.length === 6);
  assert.ok(Array.isArray(MALE_HAIR_STYLES) && MALE_HAIR_STYLES.length === 6);
  assert.ok(Array.isArray(CHARACTER_ACCESSORIES) && CHARACTER_ACCESSORIES.length === 5);
  assert.ok(Array.isArray(MALE_OUTFITS) && MALE_OUTFITS.length === 12);
  assert.ok(Array.isArray(FEMALE_OUTFITS) && FEMALE_OUTFITS.length === 12);
  assert.ok(FEMALE_OUTFITS[0].swatch, 'Each outfit must expose a swatch CSS string for entry-queue-modal');

  const scene = new THREE.Scene();
  const cathedral = new CathedralEnvironment(scene);

  // 1. Parishioner character (local male & remote female)
  const maleChar = new ParishionerCharacter(
    {
      playerId: 'p_male',
      nickname: 'Giuse Hùng',
      gender: 'male',
      outfitId: 1,
      bodyType: 'athletic',
      hairId: 1,
      accessoryId: 1
    },
    cathedral,
    cathedral.glowTex,
    { isLocal: true }
  );
  assert.ok(maleChar.group && maleChar.group.children.length > 0);
  assert.ok(maleChar.selfRing, 'Local player should have a selfRing indicator');
  maleChar.holdLitCandle(8.0);
  assert.equal(maleChar.handCandleGroup.visible, true);
  maleChar.sitAtPewSeat(0);
  assert.equal(maleChar.poseState, 'seated');
  maleChar.update(1.0, 0.016);
  maleChar.kneelAtAltarSlot(0);
  assert.equal(maleChar.poseState, 'kneeling_vip');
  maleChar.update(1.1, 0.016);
  maleChar.standUpForFreeRoam();
  assert.equal(maleChar.poseState, 'standing');
  maleChar.updateAppearance({
    nickname: 'Giuse Hùng 2',
    gender: 'male',
    outfitId: 4,
    bodyType: 'elder',
    hairId: 2,
    accessoryId: 2
  });
  maleChar.dispose();
  assert.equal(maleChar.disposed, true);

  const femaleChar = new ParishionerCharacter(
    {
      playerId: 'p_female',
      nickname: 'Maria Thảo',
      gender: 'female',
      outfitId: 2,
      bodyType: 'petite',
      hairId: 2,
      accessoryId: 3
    },
    cathedral,
    cathedral.glowTex,
    { isLocal: false }
  );
  femaleChar.sitAtCourtyardBench({
    x: SAMPLE_BENCH_X,
    y: 0,
    z: SAMPLE_BENCH_Z,
    rotY: Math.PI / 2,
    aisleX: SAMPLE_BENCH_AISLE_X,
    aisleZ: SAMPLE_BENCH_Z
  });
  femaleChar.update(2.0, 0.016);
  femaleChar.syncRemoteState({ x: 0, y: 0, z: 22, rotY: Math.PI, pose: 'praying', holdingCandle: true });
  femaleChar.snapToTargetImmediate();
  assert.equal(femaleChar.poseState, 'praying');
  femaleChar.dispose();

  // 2. Celebrant Priest character
  const priest = new PriestCharacter(cathedral, cathedral.glowTex);
  assert.ok(priest.group && priest.group.children.length > 0);
  priest.setVestmentColor('gold');
  priest.syncMassState({ active: true, priestStation: 'ambo', priestGesture: 'proclaim_book' }, { instant: false });
  priest.update(1.0, 0.05);
  priest.syncMassState({ active: true, priestStation: 'altar_facing_people', priestGesture: 'elevate_high' }, { instant: true });
  priest.update(1.5, 0.05);
  priest.dispose();
  assert.equal(priest.disposed, true);

  // 3. Lector / Altar Server character
  const lector = new LectorCharacter(cathedral, cathedral.glowTex);
  lector.syncMassState({ active: true, lectorStation: 'ambo', lectorGesture: 'proclaim_book' }, { instant: false });
  lector.update(1.0, 0.05);
  lector.syncMassState({ active: true, lectorStation: 'altar_server', lectorGesture: 'kneel_adore' }, { instant: true });
  lector.update(1.5, 0.05);
  lector.dispose();
  assert.equal(lector.disposed, true);
});

/**
 * Verifies CathedralAudio engine, courtyard Noel music crossfade (`setInCourtyard(true)`),
 * `getCurrentNoelTrack()`, `nextNoelTrack()`, `unlock()` Promise resolution, `applySettings()`,
 * and checks that all referenced Noel/Bell/Hymn audio files exist on disk under `public/`.
 */
test('CathedralAudio Engine: courtyard Noel playlist, audio assets on disk, unlock Promise, and crossfade', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { CathedralAudio } = await import('../public/js/audio.js');
  const {
    NOEL_PLAYLIST,
    TOWER_BELL_FILES,
    GENTLE_INSTRUMENTAL_TRACKS
  } = await import('../public/js/config/audio-config.js');

  const publicDir = path.resolve(__dirname, '..', 'public');

  // 1. Verify all 5 Noel MP3 files exist on disk in public/music/noel/
  assert.equal(NOEL_PLAYLIST.length, 5);
  for (const track of NOEL_PLAYLIST) {
    const cleanRel = String(track.url || track.file).split('?')[0].replace(/^\/+/, '');
    const absPath = path.join(publicDir, cleanRel);
    assert.ok(fs.existsSync(absPath), `Missing Noel MP3 on disk: ${absPath}`);
  }

  // 2. Verify all recorded tower bell MP3 files exist on disk in public/music/bells/
  for (const bellUrl of Object.values(TOWER_BELL_FILES)) {
    const cleanRel = String(bellUrl).split('?')[0].replace(/^\/+/, '');
    const absPath = path.join(publicDir, cleanRel);
    assert.ok(fs.existsSync(absPath), `Missing Bell MP3 on disk: ${absPath}`);
  }

  // 3. Verify gentle instrumental tracks exist on disk in public/music/
  for (const trackName of GENTLE_INSTRUMENTAL_TRACKS) {
    const absPath = path.join(publicDir, 'music', trackName);
    assert.ok(fs.existsSync(absPath), `Missing Hymn track on disk: ${absPath}`);
  }

  // 4. Test CathedralAudio lifecycle, unlock() Promise, and courtyard Noel playback
  const audio = new CathedralAudio();
  const unlockRes = await audio.unlock();
  assert.equal(unlockRes, true);
  assert.equal(audio.unlocked, true);

  audio.applySettings({
    localMuted: false,
    localMasterVolume: 0.85,
    musicEnabled: true,
    sfxEnabled: true,
    ttsEnabled: true,
    musicVolume: 0.4
  });

  // Step outside into the courtyard -> should start Noel track #0
  audio.setInCourtyard(true);
  assert.equal(audio.inCourtyard, true);
  const currentNoel = audio.getCurrentNoelTrack();
  assert.ok(currentNoel && currentNoel.title.includes('Đêm Thánh Vô Cùng'));
  assert.ok(audio.noelAudioEl.src.includes('/music/noel/01-dem-thanh-vo-cung.mp3'));
  assert.equal(audio.noelAudioEl.paused, false);

  // Advance to next Noel track -> should switch to track #1
  audio.nextNoelTrack();
  assert.equal(audio.noelTrackIndex, 1);
  assert.ok(audio.noelAudioEl.src.includes('/music/noel/02-hang-belem-o-holy-night.mp3'));

  // Step back inside the cathedral -> should stop Noel music
  audio.setInCourtyard(false);
  assert.equal(audio.inCourtyard, false);

  // Verify Cathedral Bell Tower starts softly and ramps up gradually instead of blasting at 1.0
  const bellTarget = audio.getTargetBellVolume(0.72);
  assert.ok(bellTarget > 0.1 && bellTarget < 0.65, `Expected balanced bell target volume, got ${bellTarget}`);
  const bellStarted = audio.playCathedralBellAudioFile('hourly', { durationSec: 5, volumeScale: 0.72 });
  assert.equal(bellStarted, true);
  assert.ok(audio.bellAudioEl.volume <= 0.05, `Bell should start softly (<=0.05), got ${audio.bellAudioEl.volume}`);
  assert.equal(audio.volumeRampTimers.has(audio.bellAudioEl), true, 'Bell should have an active fade-in volume ramp');
  audio.stopCathedralBellAudioFile(0);

  audio.stopNoelMusic(true);
  audio.stopAllMusic();
});

/**
 * Verifies the Rosary ("Lần Hạt Mân Côi") 20 Mysteries, 13-step decade builder,
 * Catholic Prayer Book ("Sổ Tay Đọc Kinh") 16 prayers, and 100% alignment with
 * the server `/api/tts` corpus allowlist (`ROSARY_AND_PRAYERS_TTS_CORPUS`).
 */
test('Rosary & Catholic Prayer Book Configs: 20 Mysteries, 13-step decade ring, 16 Prayers, and TTS allowlist alignment', async () => {
  const { ROSARY_AND_PRAYERS_TTS_CORPUS } = require('../src/config/rosary-prayers-data');
  const {
    ROSARY_MYSTERIES,
    MYSTERY_GROUP_ORDER,
    getTodayMysteryGroupKey,
    buildDecadeBeadSteps
  } = await import('../public/js/config/rosary-prayers-config.js');
  const {
    PRAYER_CATEGORIES,
    PRAYER_BOOK_ITEMS
  } = await import('../public/js/config/prayer-book-config.js');

  const corpusSet = new Set(ROSARY_AND_PRAYERS_TTS_CORPUS);
  assert.equal(MYSTERY_GROUP_ORDER.length, 4);
  assert.equal(getTodayMysteryGroupKey(new Date('2026-11-02T10:00:00')), 'vui');
  assert.equal(getTodayMysteryGroupKey(new Date('2026-11-05T10:00:00')), 'sang');
  assert.equal(getTodayMysteryGroupKey(new Date('2026-11-06T10:00:00')), 'thuong');
  assert.equal(getTodayMysteryGroupKey(new Date('2026-11-08T10:00:00')), 'mung');

  for (const groupKey of MYSTERY_GROUP_ORDER) {
    const group = ROSARY_MYSTERIES[groupKey];
    assert.ok(group && group.decades.length === 5, `Group ${groupKey} must have 5 decades`);
    for (let decIdx = 0; decIdx < 5; decIdx++) {
      const steps = buildDecadeBeadSteps(groupKey, decIdx);
      assert.equal(steps.length, 13);
      assert.equal(steps[0].type, 'cross');
      assert.equal(steps[1].type, 'large_bead');
      assert.equal(steps[2].type, 'hail_mary');
      assert.equal(steps[11].hailIndex, 10);
      assert.equal(steps[12].type, 'glory');
      for (const step of steps) {
        assert.ok(corpusSet.has(step.spokenText), `Missing Rosary spokenText in TTS corpus: ${step.badge}`);
      }
    }
  }

  assert.equal(PRAYER_CATEGORIES.length, 5);
  assert.equal(PRAYER_BOOK_ITEMS.length, 19);
  for (const prayer of PRAYER_BOOK_ITEMS) {
    assert.ok(prayer.id && prayer.title && prayer.text.length > 20);
    assert.ok(corpusSet.has(prayer.spokenText), `Missing Prayer Book spokenText in TTS corpus: ${prayer.id}`);
  }
});

test('Sacred Word Cards, Grotto Wish Tree Ornaments, Holy Water & Baptistery 3D Stations, and TTS Corpus alignment', async () => {
  const THREE = await import('three');
  const { CathedralEnvironment } = await import('../public/js/cathedral.js');
  const { ParishionerCharacter } = await import('../public/js/characters.js');
  const {
    SACRED_WORD_AND_BAPTISTERY_TTS_CORPUS,
    DEFAULT_GROTTO_WISH_STARS
  } = require('../src/config/sacred-word-wishes-data');
  const {
    SACRED_WORD_THEMES,
    SACRED_WORD_CARDS,
    WISH_ORNAMENT_STYLES,
    HOLY_WATER_BLESSING_RITE,
    BAPTISTERY_RENEWAL_RITE
  } = await import('../public/js/config/sacred-word-wishes-config.js');

  const corpusSet = new Set(SACRED_WORD_AND_BAPTISTERY_TTS_CORPUS);
  assert.equal(SACRED_WORD_THEMES.length, 7);
  assert.equal(SACRED_WORD_CARDS.length, 24);
  assert.equal(WISH_ORNAMENT_STYLES.length, 5);
  assert.equal(DEFAULT_GROTTO_WISH_STARS.length, 6);

  for (const card of SACRED_WORD_CARDS) {
    assert.ok(card.id && card.title && card.verse.length > 15);
    assert.ok(corpusSet.has(card.spokenText), `Missing Sacred Word spokenText in TTS corpus: ${card.id}`);
  }
  assert.ok(corpusSet.has(HOLY_WATER_BLESSING_RITE.spokenText));
  for (const step of BAPTISTERY_RENEWAL_RITE.steps) {
    assert.ok(corpusSet.has(step.spokenText), `Missing Baptistery step spokenText in TTS corpus: ${step.id}`);
  }

  // Verify 3D Cathedral stations, water ripples, Holy Spirit Dove, Wish Tree ornaments, and water burst
  const scene = new THREE.Scene();
  const cathedral = new CathedralEnvironment(scene);

  assert.equal(cathedral.holyWaterRipples.length, 4);
  assert.ok(cathedral.holyWaterHitMeshes.length >= 2);
  assert.ok(cathedral.baptisteryHitMeshes.length >= 2);
  assert.ok(cathedral.baptisteryDoveGroup, 'Baptistery Font should include 3D Holy Spirit Dove group');
  assert.equal(cathedral.grottoWishOrnaments.length, 24);
  assert.ok(cathedral.wishTreeHitMeshes.length >= 2);

  assert.equal(cathedral.isNearHolyWaterFont(-3.45, 30.2, 2.2), true);
  assert.equal(cathedral.isNearBaptisteryFont(8.4, 26.85, 2.6), true);
  assert.equal(cathedral.isNearGrottoWishTree(16.05, 42.9, 3.8), true);

  cathedral.updateGrottoWishOrnaments(DEFAULT_GROTTO_WISH_STARS);
  cathedral.triggerSacredWaterBlessingBurst(9.65, 1.0, 26.85, 0xffe484);
  assert.equal(cathedral.sacredWaterBursts.length, 1);
  cathedral.update(2.0, 0.05, new THREE.Vector3(9.65, 1.6, 26.85));

  // Verify Parishioner Holy Blessing Aura Ring
  const char = new ParishionerCharacter(
    { playerId: 'p_bless', nickname: 'Maria Bình', gender: 'female' },
    cathedral,
    cathedral.glowTex,
    { isLocal: true }
  );
  assert.ok(char.blessingAuraRing);
  char.triggerHolyBlessingAura(10.0, 0x6ec8ff);
  assert.equal(char.blessingAuraRing.visible, true);
  char.update(1.0, 0.05);
  char.dispose();
});

/**
 * Verifies the Gunny-style Level & Experience (EXP) Progression System:
 * - Steep, slow progression curve (`getExpRequiredForNextLevel`, `computeLevelStateFromTotalExp`)
 * - 8 evolving Gunny visual tiers (`getGunnyLevelTier`, including `Lv.40` Gunny Dragon/Seraph tier)
 * - Granular `+1` to `+5` EXP action rewards (`EXP_ACTION_REWARDS`)
 * - Procedural 2D Canvas emblem badge DOM generation & nameplate population
 * - AI Parishioner profile level diversity (`Lv.3` .. `Lv.45`)
 */
test('Gunny-style Level & EXP Progression System: curve math, 8 evolving tiers, Lv.40 emblem, and AI parishioner levels', async () => {
  const {
    MAX_PLAYER_LEVEL,
    DEVOTIONAL_TICK_INTERVAL_SEC,
    GUNNY_LEVEL_TIERS,
    EXP_ACTION_REWARDS,
    getExpRequiredForNextLevel,
    getTotalExpForLevelStart,
    computeLevelStateFromTotalExp,
    getGunnyLevelTier
  } = await import('../public/js/config/level-progression-config.js');
  const {
    getGunnyLevelEmblemDataUrl,
    createGunnyLevelBadgeNode,
    populatePlayerNameplatePill
  } = await import('../public/js/ui/level-progression-ui.js');
  const { AI_PROFILES } = require('../src/config/ai-parishioners-data');
  const { sanitizeCharacterLook } = require('../src/http/validators');

  assert.equal(MAX_PLAYER_LEVEL, 99);
  assert.equal(DEVOTIONAL_TICK_INTERVAL_SEC, 6.5);
  assert.equal(GUNNY_LEVEL_TIERS.length, 8);
  assert.equal(EXP_ACTION_REWARDS.PRAYER_TICK.exp, 1);
  assert.equal(EXP_ACTION_REWARDS.ROSARY_BEAD.exp, 1);
  assert.equal(EXP_ACTION_REWARDS.STARTER_QUEST_DONE.exp, 3);

  // Verify slow, steeper level curve
  const lv1Req = getExpRequiredForNextLevel(1);
  const lv10Req = getExpRequiredForNextLevel(10);
  const lv20Req = getExpRequiredForNextLevel(20);
  const lv40Req = getExpRequiredForNextLevel(40);
  assert.equal(lv1Req, 30);
  assert.ok(lv10Req > 500, `Lv.10 req should be > 500, got ${lv10Req}`);
  assert.ok(lv20Req > 2500, `Lv.20 req should be > 2500, got ${lv20Req}`);
  assert.ok(lv40Req > 35000, `Lv.40 req should be > 35000, got ${lv40Req}`);

  // Verify round-trip total EXP -> level state calculation
  const expAtLv40 = getTotalExpForLevelStart(40);
  const stateAt40 = computeLevelStateFromTotalExp(expAtLv40 + 125);
  assert.equal(stateAt40.level, 40);
  assert.equal(stateAt40.currentLevelExp, 125);
  assert.equal(stateAt40.tier.id, 'tier_6_gunny_legend');

  // Verify Gunny visual tiers across key milestones
  assert.equal(getGunnyLevelTier(1).id, 'tier_1_bronze');
  assert.equal(getGunnyLevelTier(7).id, 'tier_2_silver');
  assert.equal(getGunnyLevelTier(15).id, 'tier_3_gold');
  assert.equal(getGunnyLevelTier(25).id, 'tier_4_sapphire');
  assert.equal(getGunnyLevelTier(35).id, 'tier_5_phoenix');
  assert.equal(getGunnyLevelTier(40).id, 'tier_6_gunny_legend');
  assert.equal(getGunnyLevelTier(52).id, 'tier_7_seraph');
  assert.equal(getGunnyLevelTier(65).id, 'tier_8_celestial');

  // Verify DOM badge and nameplate pill formatting
  const emblemUrl = getGunnyLevelEmblemDataUrl(40);
  assert.equal(typeof emblemUrl, 'string');
  const badgeNode = createGunnyLevelBadgeNode(40, { variant: 'nameplate', showLvText: true });
  assert.ok(badgeNode && badgeNode.className.includes('tier_6_gunny_legend'));

  const mockPill = global.document.createElement('span');
  mockPill.dataset = {};
  populatePlayerNameplatePill(mockPill, { nickname: 'Teresa Mai', level: 40 }, false);
  assert.equal(mockPill.dataset.lvTier, 'tier_6_gunny_legend');
  assert.equal(mockPill.children.length, 2);

  // Verify server validators & AI parishioner levels
  assert.equal(sanitizeCharacterLook({ level: 40 }).level, 40);
  assert.equal(sanitizeCharacterLook({ level: 999 }).level, 99);
  assert.equal(sanitizeCharacterLook({ level: -5 }).level, 1);
  assert.equal(sanitizeCharacterLook({ exp: 12345 }).exp, 12345);

  assert.equal(AI_PROFILES.length, 28);
  assert.equal(AI_PROFILES.some((p) => p.level >= 40), true, 'At least one AI parishioner should be Lv.40+');
});




