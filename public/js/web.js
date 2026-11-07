/**
 * Main Entrypoint Orchestrator for the 3D Multiplayer Sacred Cathedral Web Client
 * ("Thánh Đường Bình An — Nhà Thờ 3D Trực Tuyến").
 *
 * Key responsibilities:
 * - Bootstraps persistent client preferences, profile storage, and multi-tab ownership
 *   via `initStoredClientPreferences()`.
 * - Initializes the Three.js WebGLRenderer, PerspectiveCamera, MSAA EffectComposer,
 *   UnrealBloomPass, CathedralEnvironment, Clergy, and CathedralAudio via `initSceneRenderer()`.
 * - Wires together all modular UI subsystems (`entry-queue-modal`, `hud-quick-controls`,
 *   `quests-autowalk-ui`, `sacred-actions-ui`, `community-hall-ui`, `honor-donate-ui`,
 *   `chat-voice-ui`, `confessional-ui`, `mass-liturgy-ui`) and real-time Socket.IO
 *   synchronization (`socket-client`).
 * - Binds desktop/mobile 3D input controls (`initInputControls`) and background tab
 *   visibility/wake lifecycle handlers (`initTabLifecycle`).
 * - Runs the time-sliced asynchronous 3D Cathedral build + GPU texture/shader pre-warming
 *   curtain (`runSmoothInitialBoot`) and drives the 60fps main render loop (`animate`).
 *
 * @module public/js/web
 */

import { RENDERER_CONFIG } from './config/web-config.js';
import { state } from './core/app-state.js';
import { dom } from './core/dom-registry.js';
import { initStoredClientPreferences } from './core/profile-storage.js';
import { updateProjectedOverlays } from './core/remote-players.js';
import {
  handleResize,
  initSceneRenderer,
  prewarmGpuSceneAndTexturesAsync,
  syncEnvironmentAndCourtyardAudio,
  updateDynamicQualityAndEntities
} from './core/scene-renderer.js';
import { updateCamera, updateLocalFreeRoam } from './core/player-physics.js';
import { initInputControls } from './core/input-controls.js';
import {
  hideTabSyncOverlaySmooth,
  initTabLifecycle,
  setTabSyncProgress,
  showTabSyncOverlay
} from './core/tab-lifecycle.js';

import { initEntryQueueModal } from './ui/entry-queue-modal.js';
import { initUserAuthUi } from './ui/user-auth-ui.js';
import { initHudQuickControls } from './ui/hud-quick-controls.js';
import { initQuestsAutoWalkUi } from './ui/quests-autowalk-ui.js';
import { initSacredActionsUi } from './ui/sacred-actions-ui.js';
import { initRosaryPrayerUi } from './ui/rosary-prayer-ui.js';
import { initRosaryHud } from './ui/rosary-hud.js';
import { initWordWishBaptismUi } from './ui/word-wish-baptism-ui.js';
import { initLevelProgressionUi, updateDevotionalExpTicker } from './ui/level-progression-ui.js';
import { initCommunityHallUi } from './ui/community-hall-ui.js';
import { initHonorDonateUi } from './ui/honor-donate-ui.js';
import { initChatVoiceUi } from './ui/chat-voice-ui.js';
import { initConfessionalUi } from './ui/confessional-ui.js';
import { initMassLiturgyUi } from './ui/mass-liturgy-ui.js';
import { applyRoomSnapshot, initSocketClient } from './ui/socket-client.js';

/**
 * 60fps main render loop: updates local free-roam physics, 3D Cathedral lighting
 * and bells, clergy animations, distance-culled character animations, camera
 * interpolation, post-processing bloom, and 2D screen-space nameplates/bubbles.
 */
export function animate() {
  requestAnimationFrame(animate);
  if (document.hidden) return;
  state.frameTickCounter = (state.frameTickCounter + 1) % RENDERER_CONFIG.FRAME_TICK_WRAP;
  if (!state.hasJoined && state.frameTickCounter % 4 !== 0) return;
  if (
    dom.accountPromptModal &&
    !dom.accountPromptModal.classList.contains('is-hidden') &&
    state.frameTickCounter % 6 !== 0
  ) {
    return;
  }
  const dt = Math.min(RENDERER_CONFIG.MAX_FRAME_DT, state.clock.getDelta());
  const elapsed = state.clock.elapsedTime;

  updateLocalFreeRoam(dt);
  state.cathedral.clockSkewMs = state.serverClockSkewMs;
  state.cathedral.update(elapsed, dt);
  if (state.frameTickCounter % RENDERER_CONFIG.ENV_SYNC_TICK_MOD === 0) {
    syncEnvironmentAndCourtyardAudio();
  }
  state.priest.update(elapsed, dt);
  state.lector.update(elapsed, dt);

  updateDynamicQualityAndEntities(elapsed, dt);
  updateCamera(elapsed, dt);
  state.composer.render();
  updateProjectedOverlays(performance.now());
  updateDevotionalExpTicker(dt);
}

/**
 * Waits briefly for the initial `church:init` room snapshot if not yet received
 * and applies any buffered snapshot before GPU pre-warming.
 */
async function awaitAndApplyInitialSnapshot(nextFrame) {
  if (!state.initialInitReceived) {
    await Promise.race([
      state.initialInitPromise,
      new Promise((r) => setTimeout(r, RENDERER_CONFIG.BOOT_SOCKET_WAIT_MS))
    ]);
  }
  if (state.pendingInitialSnapshot) {
    const snap = state.pendingInitialSnapshot;
    state.pendingInitialSnapshot = null;
    applyRoomSnapshot(snap, { isTabResync: false });
    await nextFrame();
  }
}

/**
 * Orchestrates the smooth initial boot sequence:
 * 1. Displays the Sacred Cathedral Loading Curtain on Frame 0.
 * 2. Builds procedural textures and 3D Cathedral architectural sections across time-sliced frames.
 * 3. Applies the initial `church:init` room snapshot once received.
 * 4. Pre-warms GPU textures and compiles WebGL shaders off-screen to prevent first-turn stutter.
 * 5. Starts the 60fps `animate()` loop and smoothly fades out the loading curtain.
 */
export async function runSmoothInitialBoot() {
  const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

  showTabSyncOverlay(
    'Đang mở cửa Đại Thánh Đường...',
    'Đang thắp nến bàn thờ, nạp kính màu & khuôn viên Giáo Xứ...',
    { progressPct: RENDERER_CONFIG.BOOT_INITIAL_PCT }
  );
  await nextFrame();
  await nextFrame();

  await state.cathedral.buildAsync((pct, subLabel) => {
    if (dom.tabSyncSubtextEl && subLabel) dom.tabSyncSubtextEl.textContent = subLabel;
    setTabSyncProgress(pct);
  });

  handleResize();
  await nextFrame();
  await awaitAndApplyInitialSnapshot(nextFrame);

  showTabSyncOverlay(
    'Đang ngân chuông & chuẩn bị Cung Thánh...',
    'Đang đồng bộ giáo dân, Bảng Công Đức & Nhà Sinh Hoạt Giáo Xứ...',
    { progressPct: RENDERER_CONFIG.PREWARM_PCT_BASE }
  );
  await nextFrame();
  await prewarmGpuSceneAndTexturesAsync();

  await nextFrame();
  await nextFrame();
  state.isInitialBooting = false;
  state.clock.getDelta();
  animate();
  hideTabSyncOverlaySmooth();
}

/**
 * Initializes all core and UI modules in deterministic dependency order
 * and launches the asynchronous 3D Cathedral boot sequence.
 */
function bootstrapCathedralClient() {
  initStoredClientPreferences();
  initSceneRenderer();
  initLevelProgressionUi();

  initMassLiturgyUi();
  initConfessionalUi();
  initChatVoiceUi();
  initHonorDonateUi();
  initCommunityHallUi();
  initQuestsAutoWalkUi();
  initSacredActionsUi();
  initRosaryPrayerUi();
  initRosaryHud();
  initWordWishBaptismUi();
  initHudQuickControls();
  initEntryQueueModal();
  initUserAuthUi();

  initInputControls();
  initTabLifecycle();
  initSocketClient();

  runSmoothInitialBoot();
}

bootstrapCathedralClient();
