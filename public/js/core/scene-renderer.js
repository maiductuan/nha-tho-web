/**
 * Three.js WebGLRenderer, PerspectiveCamera, Scene, EffectComposer, UnrealBloomPass,
 * CathedralEnvironment, Clergy, and Audio initialization, resize handling,
 * GPU pre-warming, and adaptive frame quality scaling.
 *
 * @module public/js/core/scene-renderer
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { CathedralEnvironment } from '../cathedral.js';
import { PriestCharacter, LectorCharacter } from '../priest.js';
import { CathedralAudio } from '../audio.js';
import { actions, getLocalEntry, state } from './app-state.js';
import {
  createFixedOverlayNameplate,
  dom,
  isMobileUiViewport,
  showCenterToast
} from './dom-registry.js';
import { readStorageItem } from './profile-storage.js';
import { removePlayerEntity, updateProjectedOverlays } from './remote-players.js';
import {
  CAMERA_CONFIG,
  RENDERER_CONFIG,
  STORAGE_KEYS,
  UI_CONFIG,
  VIEWPORT_CONFIG
} from '../config/web-config.js';
import { WAYPOINT_BOUNDS } from '../config/web-quests-config.js';

/**
 * Computes the bell tower volume resonance multiplier based on whether the
 * local parishioner is in the exterior courtyard or inside the nave.
 *
 * @returns {number} Volume scale multiplier
 */
export function computeBellTowerVolumeScale() {
  const local = getLocalEntry();
  if (!local || !local.char || !local.char.group) return 1.0;
  return local.char.group.position.z > WAYPOINT_BOUNDS.BELL_COURTYARD_Z
    ? UI_CONFIG.BELL_VOL_COURTYARD
    : UI_CONFIG.BELL_VOL_NAVE;
}

/**
 * Unlocks WebAudio and pending HTML5 bell audio on the first user gesture.
 */
export function handleGlobalAudioGestureUnlock() {
  const audio = state.audio;
  if (!audio) return;
  const isSuspended = Boolean(audio.ctx && audio.ctx.state === 'suspended');
  if (!audio.unlocked || audio.pendingBellTrack || isSuspended) {
    audio.unlock().catch(() => {
      // Ignore browser autoplay rejection before valid user gesture
    });
  }
}

/**
 * Attaches bell tower strike and Santa sky appearance callbacks to `state.cathedral`.
 */
function bindCathedralWorldCallbacks() {
  const cathedral = state.cathedral;
  if (!cathedral) return;
  cathedral.onHourlyBellTrigger = (_hour, ringState) => {
    actions.syncDayNightHudBadge?.(true);
    const mode = ringState && ringState.mode ? ringState.mode : 'hourly';
    const durationSec = (ringState && ringState.totalDuration) || UI_CONFIG.BELL_DEFAULT_DURATION_SEC;
    state.audio.playCathedralBellAudioFile(mode, {
      durationSec,
      offsetSec: 0,
      volumeScale: computeBellTowerVolumeScale()
    });
  };
  cathedral.onBellStrike = (ev) => {
    state.audio.playSingleTowerBellStrike(ev, { volumeScale: computeBellTowerVolumeScale() });
  };
  cathedral.onSantaAppear = () => actions.announceSantaSkyAppearance?.();
  cathedral.onSantaDepart = () => actions.syncDayNightHudBadge?.(true);
}

/**
 * Updates camera aspect/FOV and renderer/composer/bloom pixel dimensions on resize.
 */
function updateRendererAndCameraSize(w, h, nowMobile) {
  const aspect = w / h;
  state.camera.aspect = aspect;
  if (aspect < CAMERA_CONFIG.ASPECT_PORTRAIT_THRESHOLD) {
    state.camera.fov = CAMERA_CONFIG.FOV_PORTRAIT;
  } else if (w < CAMERA_CONFIG.WIDTH_NARROW_THRESHOLD) {
    state.camera.fov = CAMERA_CONFIG.FOV_NARROW;
  } else {
    state.camera.fov = CAMERA_CONFIG.FOV_WIDE;
  }
  state.camera.updateProjectionMatrix();

  const maxDpr = nowMobile ? VIEWPORT_CONFIG.DPR_MOBILE_MAX : VIEWPORT_CONFIG.DPR_DESKTOP_MAX;
  const targetDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  state.renderer.setPixelRatio(targetDpr);
  state.renderer.setSize(w, h, false);
  state.composer._pixelRatio = targetDpr;
  state.composer.setSize(w, h);

  const scale = targetDpr * RENDERER_CONFIG.BLOOM_RESOLUTION_SCALE;
  state.bloomPass.setSize(
    Math.max(RENDERER_CONFIG.BLOOM_MIN_PX, Math.floor(w * scale)),
    Math.max(RENDERER_CONFIG.BLOOM_MIN_PX, Math.floor(h * scale))
  );
}

/**
 * Restores stored desktop collapsed preference for a side board on viewport transition.
 */
function resolveDesktopBoardCollapsed(storageKey, width) {
  const saved = readStorageItem(storageKey, null);
  return saved !== null ? saved === '1' : width <= VIEWPORT_CONFIG.SIDE_BOARD_COLLAPSE_WIDTH;
}

/**
 * Collapses or restores side boards and chat drawer when crossing mobile/desktop breakpoints.
 */
function syncViewportTransitionPanels(w, nowMobile) {
  if (nowMobile && !state.wasMobileUiViewport) {
    state.honorLeftCollapsed = true;
    state.honorRightCollapsed = true;
    if (state.hasJoined && !state.isChatMinimized) {
      state.isChatMinimized = true;
      if (dom.chatPanel) dom.chatPanel.classList.add('is-hidden');
      if (dom.btnChatFab) dom.btnChatFab.classList.remove('is-active');
    }
  } else if (!nowMobile && state.wasMobileUiViewport) {
    state.honorLeftCollapsed = resolveDesktopBoardCollapsed(STORAGE_KEYS.HONOR_LEFT_COLLAPSED, w);
    state.honorRightCollapsed = resolveDesktopBoardCollapsed(STORAGE_KEYS.HONOR_RIGHT_COLLAPSED, w);
  } else if (nowMobile && !state.honorLeftCollapsed && !state.honorRightCollapsed) {
    state.honorRightCollapsed = true;
  }
  state.wasMobileUiViewport = nowMobile;
}

/**
 * Handles window resize events by updating camera, WebGL render targets, and UI panels.
 */
export function handleResize() {
  if (!state.renderer || !state.camera) return;
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  state.cachedViewW = w;
  state.cachedViewH = h;
  state.cachedCanvasRect = null;

  const nowMobile = isMobileUiViewport();
  updateRendererAndCameraSize(w, h, nowMobile);
  syncViewportTransitionPanels(w, nowMobile);

  actions.syncHonorBoardsVisibility?.();
  actions.updateActionBarButtons?.();
  actions.updateProximityPrompt?.();
  actions.updateTouchJoystickVisibility?.();
}

/**
 * Creates the Three.js WebGLRenderer, Scene, and PerspectiveCamera.
 */
function createRendererSceneAndCamera(viewW, viewH, initialDpr) {
  const renderer = new THREE.WebGLRenderer({
    canvas: dom.canvas,
    antialias: false,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(initialDpr);
  renderer.setSize(viewW, viewH, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = RENDERER_CONFIG.TONE_MAPPING_EXPOSURE;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(RENDERER_CONFIG.SCENE_BG_HEX);
  scene.fog = new THREE.FogExp2(RENDERER_CONFIG.SCENE_FOG_HEX, RENDERER_CONFIG.FOG_DENSITY_INITIAL);

  const camera = new THREE.PerspectiveCamera(
    CAMERA_CONFIG.FOV_DEFAULT,
    viewW / viewH,
    CAMERA_CONFIG.NEAR,
    CAMERA_CONFIG.FAR
  );
  camera.position.set(CAMERA_CONFIG.INIT_POS_X, CAMERA_CONFIG.INIT_POS_Y, CAMERA_CONFIG.INIT_POS_Z);
  camera.lookAt(CAMERA_CONFIG.INIT_LOOK_X, CAMERA_CONFIG.INIT_LOOK_Y, CAMERA_CONFIG.INIT_LOOK_Z);

  state.renderer = renderer;
  state.scene = scene;
  state.camera = camera;
}

/**
 * Creates the MSAA EffectComposer and half-resolution UnrealBloomPass.
 */
function createPostProcessingComposer(viewW, viewH, initialDpr, isMobile) {
  const composerTarget = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(viewW * initialDpr)),
    Math.max(1, Math.floor(viewH * initialDpr)),
    {
      type: THREE.HalfFloatType,
      samples: isMobile ? VIEWPORT_CONFIG.MSAA_SAMPLES_MOBILE : VIEWPORT_CONFIG.MSAA_SAMPLES_DESKTOP
    }
  );
  composerTarget.texture.name = 'EffectComposer.msaaRt1';

  const composer = new EffectComposer(state.renderer, composerTarget);
  const renderPass = new RenderPass(state.scene, state.camera);
  composer.addPass(renderPass);

  const scale = initialDpr * RENDERER_CONFIG.BLOOM_RESOLUTION_SCALE;
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(
      Math.max(RENDERER_CONFIG.BLOOM_MIN_PX, Math.floor(viewW * scale)),
      Math.max(RENDERER_CONFIG.BLOOM_MIN_PX, Math.floor(viewH * scale))
    ),
    RENDERER_CONFIG.BLOOM_STRENGTH,
    RENDERER_CONFIG.BLOOM_RADIUS,
    RENDERER_CONFIG.BLOOM_THRESHOLD
  );
  composer.addPass(bloomPass);

  state.composerTarget = composerTarget;
  state.composer = composer;
  state.renderPass = renderPass;
  state.bloomPass = bloomPass;
}

/**
 * Initializes the Three.js WebGLRenderer, Scene, PerspectiveCamera, EffectComposer,
 * CathedralEnvironment, Priest, Lector, and CathedralAudio singletons.
 */
export function initSceneRenderer() {
  const viewW = Math.max(1, window.innerWidth);
  const viewH = Math.max(1, window.innerHeight);
  const isMobile = isMobileUiViewport();
  const maxDpr = isMobile ? VIEWPORT_CONFIG.DPR_MOBILE_MAX : VIEWPORT_CONFIG.DPR_DESKTOP_MAX;
  const initialDpr = Math.min(window.devicePixelRatio || 1, maxDpr);

  createRendererSceneAndCamera(viewW, viewH, initialDpr);
  createPostProcessingComposer(viewW, viewH, initialDpr, isMobile);

  const cathedral = new CathedralEnvironment(state.scene, { deferBuild: true });
  const audio = new CathedralAudio();
  audio.applySettings({
    localMuted: state.localMuted,
    localMasterVolume: state.localVolPct / UI_CONFIG.DEFAULT_VOL_PCT
  });
  audio.setConfessionalVoiceEnabled(state.confessPrivateVoiceOn);

  const priest = new PriestCharacter(cathedral, cathedral.textures.softGlow);
  state.scene.add(priest.group);
  const lector = new LectorCharacter(cathedral, cathedral.textures.softGlow);
  state.scene.add(lector.group);

  state.cathedral = cathedral;
  state.audio = audio;
  state.priest = priest;
  state.lector = lector;
  state.priestNameplate = createFixedOverlayNameplate('✟ Cha Chủ Tế', 'is-priest');
  state.lectorNameplate = createFixedOverlayNameplate('📖 Người Phục Vụ', 'is-lector');
  state.clock = new THREE.Clock();

  bindCathedralWorldCallbacks();
  window.addEventListener('scroll', () => { state.cachedCanvasRect = null; }, { passive: true });
  window.addEventListener('resize', handleResize);
  window.addEventListener('pointerdown', handleGlobalAudioGestureUnlock, { passive: true });
  window.addEventListener('keydown', handleGlobalAudioGestureUnlock, { passive: true });
  window.addEventListener('touchstart', handleGlobalAudioGestureUnlock, { passive: true });
}

/**
 * Adds a texture candidate to `uniqueTextures` if it is a valid Three.js texture.
 */
function addTextureIfValid(tex, uniqueTextures) {
  if (tex && tex.isTexture) uniqueTextures.add(tex);
}

/**
 * Collects all unique Three.js textures referenced across the Cathedral scene.
 *
 * @returns {THREE.Texture[]} Deduplicated array of textures
 */
export function collectAllSceneTextures() {
  const uniqueTextures = new Set();
  const cathedral = state.cathedral;
  if (cathedral) {
    Object.values(cathedral.textures || {}).forEach((t) => addTextureIfValid(t, uniqueTextures));
    Object.values(cathedral.donationBoards || {}).forEach((b) => addTextureIfValid(b?.texture, uniqueTextures));
    (cathedral.communityHallFrames || []).forEach((f) => addTextureIfValid(f?.texture, uniqueTextures));
    addTextureIfValid(cathedral.confessionalBooth?.signTexture, uniqueTextures);
  }
  state.scene.traverse((obj) => {
    if (!obj || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      addTextureIfValid(m?.map, uniqueTextures);
      addTextureIfValid(m?.emissiveMap, uniqueTextures);
      addTextureIfValid(m?.alphaMap, uniqueTextures);
    }
  });
  return Array.from(uniqueTextures);
}

/**
 * Pre-uploads textures to the GPU in small frame-sliced batches.
 */
async function prewarmTexturesInBatches(nextFrame) {
  if (typeof state.renderer.initTexture !== 'function') return;
  const allTextures = collectAllSceneTextures();
  const batchSize = RENDERER_CONFIG.PREWARM_TEXTURE_BATCH;
  for (let i = 0; i < allTextures.length; i += batchSize) {
    const end = Math.min(allTextures.length, i + batchSize);
    for (let j = i; j < end; j++) {
      state.renderer.initTexture(allTextures[j]);
    }
    const ratio = end / Math.max(1, allTextures.length);
    const pct = RENDERER_CONFIG.PREWARM_PCT_START + Math.round(ratio * RENDERER_CONFIG.PREWARM_PCT_SPAN);
    actions.setTabSyncProgress?.(pct);
    await nextFrame();
  }
}

/**
 * Pre-warms all GPU textures, compiles scene shaders, and renders a courtyard
 * warm-up frame behind the loading curtain so runtime frame 0 has zero hitch.
 */
export async function prewarmGpuSceneAndTexturesAsync() {
  const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
  try {
    await prewarmTexturesInBatches(nextFrame);
    actions.setTabSyncProgress?.(RENDERER_CONFIG.PREWARM_PCT_COMPILE);
    await nextFrame();
    if (typeof state.renderer.compileAsync === 'function') {
      await state.renderer.compileAsync(state.scene, state.camera);
    } else if (typeof state.renderer.compile === 'function') {
      state.renderer.compile(state.scene, state.camera);
    }
    await nextFrame();

    actions.setTabSyncProgress?.(RENDERER_CONFIG.PREWARM_PCT_COURTYARD);
    const savedPos = state.camera.position.clone();
    const savedQuat = state.camera.quaternion.clone();
    const pPos = CAMERA_CONFIG.PREWARM_CAM_POS;
    const pLook = CAMERA_CONFIG.PREWARM_CAM_LOOK;
    state.camera.position.set(pPos.x, pPos.y, pPos.z);
    state.camera.lookAt(pLook.x, pLook.y, pLook.z);
    state.camera.updateMatrixWorld();
    state.renderer.render(state.scene, state.camera);
    await nextFrame();

    state.camera.position.copy(savedPos);
    state.camera.quaternion.copy(savedQuat);
    state.camera.updateMatrixWorld();
    snapSceneAndRenderCleanFrame();
    actions.setTabSyncProgress?.(RENDERER_CONFIG.PREWARM_PCT_DONE);
  } catch (_err) {
    // Fallback to immediate clean frame if GPU pre-warm encounters context limits
    snapSceneAndRenderCleanFrame();
    actions.setTabSyncProgress?.(RENDERER_CONFIG.PREWARM_PCT_DONE);
  }
}

/**
 * Snaps all remote characters, clergy, and camera to their authoritative targets
 * and renders a single clean frame.
 */
export function snapSceneAndRenderCleanFrame() {
  state.clock.getDelta();
  const elapsed = state.clock.elapsedTime;
  const snapDt = RENDERER_CONFIG.SNAP_FRAME_DT;

  for (const [pid, entry] of Array.from(state.playersMap.entries())) {
    if (entry.char.isExiting) {
      removePlayerEntity(pid, { walkOut: false });
    } else {
      entry.char.snapToTargetImmediate();
      entry.char.update(elapsed, snapDt);
    }
  }

  state.priest.syncMassState(state.currentMassState, { instant: true });
  state.lector.syncMassState(state.currentMassState, { instant: true });
  state.priest.update(elapsed, snapDt);
  state.lector.update(elapsed, snapDt);
  state.cathedral.update(elapsed, snapDt);

  actions.updateCamera?.(elapsed, 1.0);
  state.composer.render();
  updateProjectedOverlays(performance.now());
}

/**
 * Checks whether the local player crossed between the Interior Nave and
 * Exterior Courtyard, updating fog density and Noel/Hymn audio accordingly.
 */
export function syncEnvironmentAndCourtyardAudio() {
  actions.syncDayNightHudBadge?.(false);
  const local = getLocalEntry();
  if (!local) return;

  const inCourtyardNow = local.char.group.position.z > WAYPOINT_BOUNDS.COURTYARD_PORTAL_Z;
  if (state.scene.fog) {
    const isPanoramic = inCourtyardNow || state.camDist > CAMERA_CONFIG.PANORAMIC_DIST_THRESHOLD;
    state.scene.fog.density = isPanoramic
      ? RENDERER_CONFIG.FOG_DENSITY_COURTYARD
      : RENDERER_CONFIG.FOG_DENSITY_NAVE;
  }

  if (local._wasInCourtyard === inCourtyardNow) return;
  const hadPrev = local._wasInCourtyard !== undefined;
  local._wasInCourtyard = inCourtyardNow;
  state.audio.setInCourtyard(inCourtyardNow);
  actions.updateActionBarButtons?.();

  if (hadPrev && state.hasJoined) {
    if (inCourtyardNow) {
      const noelTrack = state.audio.getCurrentNoelTrack();
      const title = noelTrack ? noelTrack.title : 'Danh sách Nhạc Noel Giáng Sinh';
      showCenterToast(`🎄 Bạn đã ra khuôn viên sân Nhà Thờ — Đang phát: ${title}`);
    } else {
      showCenterToast('⛪ Bạn đã bước vào trong Đại Thánh Đường');
    }
  }
}

/**
 * Updates bloom toggle, shadow caster budget, and character animations each frame.
 */
export function updateDynamicQualityAndEntities(elapsed, dt) {
  const totalEntities = state.playersMap.size;
  const camX = state.camera.position.x;
  const camZ = state.camera.position.z;
  const limitShadows = totalEntities > RENDERER_CONFIG.SHADOW_LIMIT_ENTITIES;
  let activeShadowCasters = 0;
  let idx = 0;

  const disableBloom =
    totalEntities >= RENDERER_CONFIG.BLOOM_DISABLE_TOTAL_ENTITIES ||
    (totalEntities >= RENDERER_CONFIG.BLOOM_DISABLE_MOBILE_ENTITIES && isMobileUiViewport());
  if (state.bloomPass.enabled !== !disableBloom) {
    state.bloomPass.enabled = !disableBloom;
  }

  for (const entry of state.playersMap.values()) {
    const char = entry.char;
    const dx = char.group.position.x - camX;
    const dz = char.group.position.z - camZ;
    const distSq = dx * dx + dz * dz;
    const isDistant = !char.isLocal && distSq > RENDERER_CONFIG.DISTANT_ENTITY_DIST_SQ;

    if (limitShadows) {
      const canCast =
        char.isLocal ||
        (distSq <= RENDERER_CONFIG.SHADOW_MAX_DIST_SQ &&
          activeShadowCasters < RENDERER_CONFIG.SHADOW_MAX_CASTERS);
      char.setShadowsEnabled(canCast);
      if (canCast) activeShadowCasters++;
    } else if (!char.shadowsEnabled) {
      char.setShadowsEnabled(true);
    }

    const skipPoseTick =
      isDistant &&
      (state.frameTickCounter + idx) % RENDERER_CONFIG.DISTANT_POSE_TICK_MOD !== 0;
    char.update(elapsed, dt, { isDistant, skipPoseTick });
    idx++;
  }
}

actions.handleResize = handleResize;
actions.snapSceneAndRenderCleanFrame = snapSceneAndRenderCleanFrame;
actions.prewarmGpuSceneAndTexturesAsync = prewarmGpuSceneAndTexturesAsync;
