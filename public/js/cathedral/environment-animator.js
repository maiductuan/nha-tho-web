/**
 * Frame-by-frame environment animation controller: 24-hour solar/lunar sky cycle,
 * articulated bronze bell tower tolling, flying Santa Claus & Reindeer sleigh,
 * fairy light patterns, liturgical vessel elevation, and dust particle drift.
 *
 * @module public/js/cathedral/environment-animator
 */

import { ANIMATOR_CONFIG, DAY_NIGHT_KEYFRAMES } from '../config/cathedral-config.js';
import { randomFloat } from '../core/math-utils.js';
import {
  buildFlyingSantaSleigh,
  triggerSantaVisitNow,
  updateFlyingSantaSleigh
} from './floor-foundation.js';
import {
  triggerHourlyBellRing,
  triggerPreMassBellRing,
  stopBellRing,
  updateTowerBellsAnimation
} from './narthex-organ.js';

export {
  buildFlyingSantaSleigh,
  triggerSantaVisitNow,
  updateFlyingSantaSleigh,
  triggerHourlyBellRing,
  triggerPreMassBellRing,
  stopBellRing,
  updateTowerBellsAnimation
};

const MS_TO_SEC = 0.001;
const MINUTES_PER_HOUR = 60;
const PAD_DIGITS = 2;
const DEFAULT_LAST_BELL_SEC = -999;
const MIN_KEYFRAME_SPAN = 0.001;
const SMOOTHSTEP_C1 = 3;
const SMOOTHSTEP_C2 = 2;
const HALF_FACTOR = 0.5;
const STRIDE_3 = 3;

/**
 * Sets the time-of-day override mode ('auto', 'day', 'sunset', 'night').
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {string} [mode='auto'] - Requested mode
 * @returns {string} Active time override mode
 */
export function setTimeOverrideMode(ctx, mode = 'auto') {
  const allowed = ANIMATOR_CONFIG.allowedTimeModes;
  ctx.timeOverrideMode = allowed.includes(mode) ? mode : 'auto';
  return ctx.timeOverrideMode;
}

/**
 * Cycles through the allowed time-of-day override modes in order.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @returns {string} Active time override mode
 */
export function cycleTimeOverrideMode(ctx) {
  const order = ANIMATOR_CONFIG.allowedTimeModes;
  const curIdx = order.indexOf(ctx.timeOverrideMode);
  ctx.timeOverrideMode = order[(curIdx + 1) % order.length];
  return ctx.timeOverrideMode;
}

/**
 * Computes current solar hour, updates formatted clock text, and triggers canonical auto-bells.
 */
function computeSolarHourAndAutoBell(ctx, elapsedSec, dn) {
  const nowMs = Date.now() + (ctx.clockSkewMs || 0);
  const u = (((nowMs % dn.cycleMs) + dn.cycleMs) % dn.cycleMs) / dn.cycleMs;
  const autoSolarHour = u < dn.dayFraction
    ? dn.dawnStartHour + (u / dn.dayFraction) * dn.daySpanHours
    : (dn.duskStartHour + ((u - dn.dayFraction) / dn.nightFraction) * dn.nightSpanHours) % ANIMATOR_CONFIG.bell.hoursInDay;

  const solarHour = dn.overrideHours[ctx.timeOverrideMode] ?? autoSolarHour;
  const clockSolarHour = ctx.timeOverrideMode === 'auto' ? solarHour : autoSolarHour;
  const hh = Math.floor(clockSolarHour) % ANIMATOR_CONFIG.bell.hoursInDay;
  const mm = Math.floor((clockSolarHour - Math.floor(clockSolarHour)) * MINUTES_PER_HOUR);
  const minuteKey = hh * MINUTES_PER_HOUR + mm;
  if (minuteKey !== ctx._lastClockMinuteKey) {
    ctx._lastClockMinuteKey = minuteKey;
    ctx.dayNightState.clockText = `${String(hh).padStart(PAD_DIGITS, '0')}:${String(mm).padStart(PAD_DIGITS, '0')}`;
  }
  ctx.dayNightState.clockSolarHour = clockSolarHour;

  const syncedSec = nowMs * MS_TO_SEC;
  if (ctx._lastBellGameHour === null) {
    ctx._lastBellGameHour = hh;
  } else if (hh !== ctx._lastBellGameHour) {
    ctx._lastBellGameHour = hh;
    const sinceLastAutoSec = syncedSec - (ctx._lastAutoBellSyncedSec || DEFAULT_LAST_BELL_SEC);
    const minCooldownSec = hh === 0 ? dn.midnightCooldownSec : dn.canonicalCooldownSec;
    if (dn.canonicalHours.includes(hh) && sinceLastAutoSec >= minCooldownSec) {
      ctx._lastAutoBellSyncedSec = syncedSec;
      triggerHourlyBellRing(ctx, hh, elapsedSec);
    }
  }
  return solarHour;
}

/**
 * Resolves the active day/night phase metadata and interpolated keyframe pair.
 */
function resolveDayNightKeyframe(ctx, solarHour, dn) {
  let matchedPhase = dn.defaultNightPhase;
  for (const p of dn.phases) {
    if (solarHour >= p.min && solarHour < p.max) {
      matchedPhase = p;
      break;
    }
  }
  let k0 = DAY_NIGHT_KEYFRAMES[0];
  let k1 = DAY_NIGHT_KEYFRAMES[1];
  for (let i = 0; i < DAY_NIGHT_KEYFRAMES.length - 1; i++) {
    if (solarHour >= DAY_NIGHT_KEYFRAMES[i].h && solarHour <= DAY_NIGHT_KEYFRAMES[i + 1].h) {
      k0 = DAY_NIGHT_KEYFRAMES[i];
      k1 = DAY_NIGHT_KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(MIN_KEYFRAME_SPAN, k1.h - k0.h);
  const t = Math.max(0, Math.min(1, (solarHour - k0.h) / span));
  const smoothT = t * t * (SMOOTHSTEP_C1 - SMOOTHSTEP_C2 * t);
  const nightFactor = k0.night + (k1.night - k0.night) * smoothT;

  ctx.dayNightState.solarHour = solarHour;
  ctx.dayNightState.phaseKey = matchedPhase.key;
  ctx.dayNightState.phaseLabel = matchedPhase.label;
  ctx.dayNightState.icon = matchedPhase.icon;
  ctx.dayNightState.nightFactor = nightFactor;
  ctx.dayNightState.mode = ctx.timeOverrideMode;
  return { k0, k1, smoothT, nightFactor };
}

/**
 * Updates sun/moon orbital coordinates and starField rotation.
 */
function updateCelestialOrbits(ctx, solarHour, nightFactor, elapsedSec, dn) {
  const dayArcAngle = ((solarHour - dn.dawnStartHour) / dn.daySpanHours) * Math.PI;
  const sunX = Math.cos(dayArcAngle) * dn.sunArcR;
  const sunY = Math.sin(dayArcAngle) * dn.sunArcH;
  const sunZ = dn.sunBaseZ - Math.sin(dayArcAngle) * dn.sunArcZ;
  if (ctx.sunGroup) {
    ctx.sunGroup.visible = sunY > dn.sunMinVisibleY;
    ctx.sunGroup.position.set(sunX, sunY, sunZ);
  }
  const nightHours = solarHour >= dn.duskStartHour ? solarHour - dn.duskStartHour : solarHour + dn.moonNightWrapAdd;
  const moonArcAngle = (nightHours / dn.nightSpanHours) * Math.PI;
  const moonX = -Math.cos(moonArcAngle) * dn.moonArcR;
  const moonY = Math.max(dn.moonMinY, Math.sin(moonArcAngle) * dn.moonArcH);
  if (ctx.moonGroup) {
    ctx.moonGroup.visible = nightFactor > dn.moonMinNightFactor;
    ctx.moonGroup.position.set(moonX, moonY, dn.moonZ);
  }
  if (ctx.starField) {
    ctx.starField.material.opacity = Math.max(0, (nightFactor - dn.starNightThreshold) / dn.starNightSpan) *
      (dn.starOpBase + Math.sin(elapsedSec * dn.starOpFreq) * dn.starOpAmp);
    ctx.starField.rotation.y = elapsedSec * dn.starRotSpeed;
  }
  return { sunX, sunY, sunZ, moonX, moonY };
}

/**
 * Updates sky dome shader uniforms, directional/hemisphere lights, and fog color.
 */
function updateSkyShaderAndSceneLights(ctx, kf, orb, dn) {
  const { k0, k1, smoothT, nightFactor } = kf;
  const { sunX, sunY, sunZ, moonX, moonY } = orb;
  if (ctx.skyUniforms) {
    ctx.skyUniforms.uZenithColor.value.copy(ctx._tmpZenithCol.setHex(k0.zenith).lerp(ctx._tmpHorizonCol.setHex(k1.zenith), smoothT));
    ctx.skyUniforms.uHorizonColor.value.copy(ctx._tmpHorizonCol.setHex(k0.horizon).lerp(ctx._tmpGroundCol.setHex(k1.horizon), smoothT));
    ctx.skyUniforms.uGroundColor.value.copy(ctx._tmpGroundCol.setHex(k0.ground).lerp(ctx._tmpSunCol.setHex(k1.ground), smoothT));
    ctx.skyUniforms.uSunGlowColor.value.copy(ctx._tmpSunCol.setHex(k0.sunGlow).lerp(ctx._tmpHemiSkyCol.setHex(k1.sunGlow), smoothT));
    ctx.skyUniforms.uSunGlowStrength.value = k0.glowStr + (k1.glowStr - k0.glowStr) * smoothT;
    const isDayGlow = nightFactor < dn.sunDirNightThreshold;
    ctx.skyUniforms.uSunDir.value.set(
      isDayGlow ? sunX : moonX,
      isDayGlow ? Math.max(dn.sunDirMinY, sunY) : moonY,
      (isDayGlow ? sunZ : dn.moonZ) - dn.sunDirSubZ
    ).normalize();
  }
  if (ctx.hemiLight) {
    ctx.hemiLight.color.copy(ctx._tmpHemiSkyCol.setHex(k0.hemiSky).lerp(ctx._tmpHemiGndCol.setHex(k1.hemiSky), smoothT));
    ctx.hemiLight.groundColor.copy(ctx._tmpHemiGndCol.setHex(k0.hemiGnd).lerp(ctx._tmpFogCol.setHex(k1.hemiGnd), smoothT));
    ctx.hemiLight.intensity = k0.hemiInt + (k1.hemiInt - k0.hemiInt) * smoothT;
  }
  if (ctx.dirLight) {
    ctx.dirLight.color.copy(ctx._tmpSunCol.setHex(k0.dirCol).lerp(ctx._tmpFogCol.setHex(k1.dirCol), smoothT));
    ctx.dirLight.intensity = k0.dirInt + (k1.dirInt - k0.dirInt) * smoothT;
    if (nightFactor < dn.sunDirNightThreshold) {
      ctx.dirLight.position.set(Math.max(-dn.dirMaxX, Math.min(dn.dirMaxX, sunX * dn.dirScaleX)), Math.max(dn.dirMinY, sunY * dn.dirScaleY), dn.dirDayZ);
    } else {
      ctx.dirLight.position.set(...dn.dirNightPos);
    }
  }
  if (ctx.scene && ctx.scene.fog && ctx.skyUniforms) {
    ctx.scene.fog.color.copy(ctx._tmpFogCol.setHex(dn.fogBaseHex).lerp(ctx.skyUniforms.uHorizonColor.value, dn.fogLerp));
  }
}

/**
 * Updates the 6 fairy light channels, Star of Bethlehem halo, and grotto/courtyard lanterns.
 */
function updateFairyAndGrottoChannels(ctx, nightFactor, elapsedSec, dn) {
  const nightBoost = dn.fairyNightBase + nightFactor * dn.fairyNightAmp;
  const patternMode = Math.floor(elapsedSec / dn.fairyPatternSec) % dn.fairyPatternCount;
  for (let ch = 0; ch < ctx.fairyLightChannels.length; ch++) {
    const fc = ctx.fairyLightChannels[ch];
    let wave = HALF_FACTOR;
    if (patternMode === 0) {
      wave = HALF_FACTOR + HALF_FACTOR * Math.sin(elapsedSec * dn.fairyMode0Freq - fc.phase * dn.fairyMode0PhaseScale);
    } else if (patternMode === 1) {
      wave = Math.sin(elapsedSec * dn.fairyMode1Freq + (ch % SMOOTHSTEP_C2) * Math.PI) > 0 ? dn.fairyMode1High : dn.fairyMode1Low;
    } else {
      wave = dn.fairyMode2Base +
        dn.fairyMode2Amp1 * Math.sin(elapsedSec * dn.fairyMode2Freq1 + fc.phase * dn.fairyMode2PhaseScale) +
        dn.fairyMode2Amp2 * Math.cos(elapsedSec * dn.fairyMode2Freq2 - ch);
    }
    const bright = Math.max(dn.fairyMinBright, Math.min(1.0, wave)) * nightBoost;
    fc.mat.color.copy(fc.darkColor).lerp(bright > dn.fairyAltThreshold ? fc.altColor : fc.baseColor, bright);
  }
  if (ctx.bethlehemStarHalo) {
    const s = (dn.bethlehemStarBase + nightFactor * dn.bethlehemStarNightAdd) + Math.sin(elapsedSec * dn.bethlehemStarFreq) * dn.bethlehemStarAmp;
    ctx.bethlehemStarHalo.scale.set(s, s, 1);
  }
  if (ctx.babyJesusHalo) {
    const bs = dn.babyHaloBase + Math.sin(elapsedSec * dn.babyHaloFreq) * dn.babyHaloAmp;
    ctx.babyJesusHalo.scale.set(bs, bs, 1);
  }
  for (const gl of ctx.grottoPointLights) {
    gl.light.intensity = gl.base * (1.0 + nightFactor * dn.grottoLightNightAdd) + Math.sin(elapsedSec * dn.grottoLightFreq + gl.phase) * dn.grottoLightAmp;
  }
  for (let i = 0; i < ctx.courtyardLanternHalos.length; i++) {
    const ls = (dn.lanternBase + nightFactor * dn.lanternNightAdd) + Math.sin(elapsedSec * dn.lanternFreq + i) * dn.lanternAmp;
    ctx.courtyardLanternHalos[i].scale.set(ls, ls, 1);
  }
}

/**
 * Updates the 24-hour day/night sky cycle, celestial bodies, and exterior Christmas lighting.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} elapsedSec - Elapsed runtime seconds
 */
export function updateDayNightAndGrottoLights(ctx, elapsedSec) {
  const dn = ANIMATOR_CONFIG.dayNight;
  const solarHour = computeSolarHourAndAutoBell(ctx, elapsedSec, dn);
  const kf = resolveDayNightKeyframe(ctx, solarHour, dn);
  const orb = updateCelestialOrbits(ctx, solarHour, kf.nightFactor, elapsedSec, dn);
  updateSkyShaderAndSceneLights(ctx, kf, orb, dn);
  updateFairyAndGrottoChannels(ctx, kf.nightFactor, elapsedSec, dn);
}

/**
 * Resolves target positions and divine halo/beam opacities for the Eucharistic vessels.
 */
function resolveVesselTargets(mode, baseY, elapsedSec, up) {
  let hostX = up.hostRestX;
  let hostY = baseY + up.hostRestAddY;
  let chaliceX = up.chaliceRestX;
  let chaliceY = baseY;
  let haloOp = 0.0;
  let beamOp = 0.0;
  const elevWave = Math.sin(elapsedSec * up.elevateWaveFreq) * up.elevateWaveAmp;

  if (mode === 'offertory') {
    hostY = baseY + up.offertoryHostAddY;
    chaliceY = baseY + up.offertoryChaliceAddY;
    haloOp = up.offertoryHaloOp;
    beamOp = up.offertoryBeamOp;
  } else if (mode === 'elevate_host') {
    hostX = 0.0;
    hostY = baseY + up.elevateHostAddY + elevWave;
    haloOp = up.elevateHostHaloOp;
    beamOp = up.elevateHostBeamOp;
  } else if (mode === 'elevate_chalice') {
    chaliceX = 0.0;
    chaliceY = baseY + up.elevateChaliceAddY + elevWave;
    haloOp = up.elevateChaliceHaloOp;
    beamOp = up.elevateChaliceBeamOp;
  } else if (mode === 'communion') {
    haloOp = up.communionHaloOp;
    beamOp = up.communionBeamOp;
  } else if (mode === 'blessing') {
    haloOp = up.blessingHaloOp;
    beamOp = up.blessingBeamOp;
  }
  return { hostX, hostY, chaliceX, chaliceY, haloOp, beamOp };
}

/**
 * Smoothly interpolates the Sacred Host, Chalice, Eucharist halo, and Sanctuary beam.
 */
function updateLiturgicalVesselsAnimation(ctx, elapsedSec, dt, up) {
  if (!ctx.altarHostGroup || !ctx.altarChaliceGroup) return;
  const baseY = ctx.vesselBaseY || up.defaultVesselBaseY;
  const lerp = Math.min(1, dt * up.vesselLerpRate);
  const tgt = resolveVesselTargets(ctx.liturgicalEffectMode, baseY, elapsedSec, up);

  ctx.altarHostGroup.position.x += (tgt.hostX - ctx.altarHostGroup.position.x) * lerp;
  ctx.altarHostGroup.position.y += (tgt.hostY - ctx.altarHostGroup.position.y) * lerp;
  ctx.altarChaliceGroup.position.x += (tgt.chaliceX - ctx.altarChaliceGroup.position.x) * lerp;
  ctx.altarChaliceGroup.position.y += (tgt.chaliceY - ctx.altarChaliceGroup.position.y) * lerp;

  if (ctx.eucharistHaloSprite) {
    if (ctx.liturgicalEffectMode === 'elevate_chalice') {
      ctx.eucharistHaloSprite.position.set(
        ctx.altarChaliceGroup.position.x - ctx.altarHostGroup.position.x,
        ctx.altarChaliceGroup.position.y + up.chaliceHaloOffY - ctx.altarHostGroup.position.y,
        0
      );
    } else {
      ctx.eucharistHaloSprite.position.set(0, 0, 0);
    }
    ctx.eucharistHaloSprite.material.opacity += (tgt.haloOp - ctx.eucharistHaloSprite.material.opacity) * lerp;
    const haloVisible = ctx.eucharistHaloSprite.material.opacity > up.minVisibleOp;
    ctx.eucharistHaloSprite.visible = haloVisible;
    if (haloVisible) {
      const hs = up.eucharistHaloBase + Math.sin(elapsedSec * up.eucharistHaloFreq) * up.eucharistHaloAmp;
      ctx.eucharistHaloSprite.scale.set(hs, hs, 1);
    }
  }
  if (ctx.sanctuaryDivineBeam) {
    ctx.sanctuaryDivineBeam.material.opacity += (tgt.beamOp - ctx.sanctuaryDivineBeam.material.opacity) * lerp;
    ctx.sanctuaryDivineBeam.visible = ctx.sanctuaryDivineBeam.material.opacity > up.minVisibleOp;
  }
}

/**
 * Updates rising incense dust particles, VIP floor halos, and confessional curtain slide.
 */
function updateDustAndConfessionalAnimation(ctx, elapsedSec, dt, up) {
  if (ctx.dustParticles) {
    const posAttr = ctx.dustParticles.geometry.getAttribute('position');
    const arr = posAttr.array;
    const speeds = ctx.dustParticles.geometry.userData.speeds;
    const swayBase = elapsedSec * up.dustSwayFreq;
    const swayDt = up.dustSwaySpeed * dt;
    for (let i = 0; i < posAttr.count; i++) {
      const i3 = i * STRIDE_3;
      let y = arr[i3 + 1] + speeds[i] * dt;
      let x = arr[i3] + Math.sin(swayBase + i) * swayDt;
      if (y > up.dustMaxY) {
        y = up.dustMinY;
        x = (randomFloat() - HALF_FACTOR) * up.dustSpanX;
      }
      arr[i3] = x;
      arr[i3 + 1] = y;
    }
    posAttr.needsUpdate = true;
  }
  for (let i = 0; i < up.vipSlotCount; i++) {
    const slot = ctx.kneelSlotPositions[i];
    if (slot && slot.haloMesh) slot.haloMesh.rotation.z = elapsedSec * up.vipHaloRotSpeed;
  }
  if (ctx.confessionalBooth) {
    const cb = ctx.confessionalBooth;
    const targetScaleX = cb.busy ? up.confessionalBusyScaleX : up.confessionalIdleScaleX;
    const targetPosX = cb.busy ? up.confessionalBusyPosX : up.confessionalIdlePosX;
    const cLerp = Math.min(1, dt * up.confessionalLerpRate);
    cb.curtainMesh.scale.x += (targetScaleX - cb.curtainMesh.scale.x) * cLerp;
    cb.curtainMesh.position.x += (targetPosX - cb.curtainMesh.position.x) * cLerp;
    if (cb.grilleMat) {
      cb.grilleMat.emissiveIntensity = up.grilleEmissiveBase + Math.sin(elapsedSec * up.grilleEmissiveFreq) * up.grilleEmissiveAmp;
    }
  }
}

/**
 * Animates Holy Water ripples & motes, Baptistery Font ripples & Dove,
 * Grotto Wish Tree ornaments & Scripture Stand star, and active water blessing bursts.
 */
function updateSacredWaterAndWishTreeAnimations(ctx, elapsedSec, dt) {
  if (ctx.holyWaterRipples) {
    for (const rp of ctx.holyWaterRipples) {
      const u = ((elapsedSec * 0.55 + rp.phase) % 1 + 1) % 1;
      const scale = 0.72 + u * 0.95;
      rp.mesh.scale.set(scale, scale, 1);
      rp.mat.opacity = Math.sin(u * Math.PI) * 0.52;
    }
  }
  if (ctx.holyWaterMotes) {
    for (const m of ctx.holyWaterMotes) {
      const cycle = ((elapsedSec * 0.48 + m.phase) % 1 + 1) % 1;
      m.mesh.position.y = m.baseY + cycle * 0.34;
      m.mesh.position.x = m.baseX + Math.sin(elapsedSec * 2.4 + m.phase) * 0.035;
      m.mesh.position.z = m.baseZ + Math.cos(elapsedSec * 2.4 + m.phase) * 0.035;
    }
  }
  if (ctx.baptisteryWaterRipples) {
    for (const rp of ctx.baptisteryWaterRipples) {
      const u = ((elapsedSec * 0.45 + rp.phase) % 1 + 1) % 1;
      const scale = 0.65 + u * 0.85;
      rp.mesh.scale.set(scale, scale, 1);
      rp.mat.opacity = Math.sin(u * Math.PI) * 0.56;
    }
  }
  if (ctx.baptisteryDoveGroup) {
    ctx.baptisteryDoveGroup.position.y = 1.66 + Math.sin(elapsedSec * 2.1) * 0.025;
    ctx.baptisteryDoveGroup.rotation.y = Math.sin(elapsedSec * 0.85) * 0.18;
  }
  if (ctx.grottoWishOrnaments) {
    for (const orn of ctx.grottoWishOrnaments) {
      orn.group.position.y = orn.baseY + Math.sin(elapsedSec * 2.2 + orn.phase) * 0.028;
      orn.gemMesh.rotation.y = elapsedSec * 1.15 + orn.phase;
    }
  }
  if (ctx.grottoWordWishStand?.topStar) {
    ctx.grottoWordWishStand.topStar.rotation.y = elapsedSec * 1.4;
    ctx.grottoWordWishStand.topStar.position.y = 2.86 + Math.sin(elapsedSec * 2.5) * 0.032;
  }
  if (ctx.indoorWordWishTree?.topStar) {
    ctx.indoorWordWishTree.topStar.rotation.y = elapsedSec * 1.4;
    ctx.indoorWordWishTree.topStar.position.y = 2.86 + Math.sin(elapsedSec * 2.5 + 1.2) * 0.032;
  }
  if (ctx.sacredWaterBursts && ctx.sacredWaterBursts.length > 0) {
    for (let i = ctx.sacredWaterBursts.length - 1; i >= 0; i--) {
      const b = ctx.sacredWaterBursts[i];
      b.age += dt;
      if (b.age >= b.duration) {
        ctx.root.remove(b.group);
        b.dropGeo.dispose();
        b.aquaMat.dispose();
        b.goldMat.dispose();
        ctx.sacredWaterBursts.splice(i, 1);
        continue;
      }
      const progress = b.age / b.duration;
      const alpha = Math.max(0, 1 - progress);
      b.aquaMat.opacity = alpha * 0.92;
      b.goldMat.opacity = alpha * 0.92;
      for (const d of b.droplets) {
        d.vy -= 2.4 * dt;
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y = Math.max(0.02, d.mesh.position.y + d.vy * dt);
        d.mesh.position.z += d.vz * dt;
      }
    }
  }
}

/**
 * Master per-frame update for the Cathedral environment.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} elapsedSec - Elapsed runtime seconds
 * @param {number} dt - Frame delta seconds
 */
export function updateEnvironment(ctx, elapsedSec, dt) {
  const up = ANIMATOR_CONFIG.update;
  updateDayNightAndGrottoLights(ctx, elapsedSec);
  updateTowerBellsAnimation(ctx, elapsedSec, dt);

  for (const f of ctx.altarFlames) {
    const flicker = up.altarFlameBase + Math.sin(elapsedSec * up.altarFlameFreq1 + f.phase) * up.altarFlameAmp1 +
      Math.cos(elapsedSec * up.altarFlameFreq2 + f.phase) * up.altarFlameAmp2;
    f.sprite.scale.set(up.altarFlameScaleX * flicker, up.altarFlameScaleY * flicker, 1);
    f.sprite.position.y = f.baseY + Math.sin(elapsedSec * up.altarFlameWaveFreq + f.phase) * up.altarFlameWaveAmp;
  }
  for (const vc of ctx.votiveCandles) {
    if (!vc.lit) continue;
    const fl = up.votiveBase + Math.sin(elapsedSec * up.votiveFreq + vc.phase) * up.votiveAmp;
    vc.flameSprite.scale.set(up.votiveScaleX * fl, up.votiveScaleY * fl, 1);
  }
  for (const pl of ctx.sanctuaryPointLights) {
    pl.light.intensity = pl.base + Math.sin(elapsedSec * up.sancLightFreq + pl.phase) * up.sancLightAmp;
  }
  if (ctx.crossHaloSprite) {
    const isConsecration = ctx.liturgicalEffectMode === 'elevate_host' ||
      ctx.liturgicalEffectMode === 'elevate_chalice' || ctx.liturgicalEffectMode === 'blessing';
    const s = up.crossHaloBase + (isConsecration ? up.crossHaloBoost : 0) + Math.sin(elapsedSec * up.crossHaloFreq) * up.crossHaloAmp;
    ctx.crossHaloSprite.scale.set(s, s, 1);
  }
  for (const gr of ctx.godRays) {
    gr.mesh.material.opacity = gr.baseOpacity * (up.godRayBase + Math.sin(elapsedSec * up.godRayFreq + gr.phase) * up.godRayAmp);
  }
  updateLiturgicalVesselsAnimation(ctx, elapsedSec, dt, up);
  updateDustAndConfessionalAnimation(ctx, elapsedSec, dt, up);
  updateSacredWaterAndWishTreeAnimations(ctx, elapsedSec, dt);
  updateFlyingSantaSleigh(ctx, elapsedSec, dt);
}

export { updateEnvironment as update };
