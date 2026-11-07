/**
 * High-Craft Procedural Cathedral Texture Generator Facade.
 * Re-exports all 3D surface, stained glass, honor board, confessional,
 * nativity grotto, bell tower clock, and community wall textures.
 *
 * @module public/js/textures
 */

export {
  createRedCarpetTexture,
  createMarbleFloorTexture,
  createWoodTexture,
  createAltarClothTexture,
  createCathedralBrickWallTexture,
  createStoneAshlarTexture
} from './textures/surface-textures.js';

export {
  createStainedGlassTexture,
  createSoftGlowTexture,
  createHaloRingTexture,
  createLightBeamTexture,
  createCrossingMedallionTexture,
  createBellTowerClockTexture
} from './textures/stained-glass-textures.js';

export { createRoseWindowTexture } from './textures/rose-window-texture.js';

export {
  renderHonorBoardCanvas,
  createHonorBoardTexture
} from './textures/honor-board-texture.js';

export {
  createConfessionalGrilleTexture,
  renderConfessionalSignCanvas,
  createConfessionalSignTexture,
  createQueueFloorBadgeTexture
} from './textures/confessional-sign-texture.js';

export {
  createNativityGloriaBannerTexture,
  createGrottoPlaqueTexture,
  createGrottoDonationBoxTexture,
  createGrottoDonationSignTexture,
  createCommunityHallSignTexture,
  createCommunityWallBannerTexture,
  createCommunityWallShareCtaTexture
} from './textures/plaque-banner-textures.js';

export {
  renderGoodDeedWallFrameCanvas,
  createGoodDeedWallFrameTexture
} from './textures/good-deed-frame-texture.js';
