/**
 * AI Parishioners Domain Service Index & System Factory (`createAiParishionerSystem`,
 * `createAiParishionerDirector`).
 *
 * Coordinates the 28 autonomous 3D AI parishioners, obstacle-free Gothic Basilica
 * waypoint navigation, pew/kneeler occupancy, votive candle intentions, and social
 * greetings inside the 3D Cathedral.
 *
 * @module src/services/ai-parishioners
 */
'use strict';

const { AI_PROFILES } = require('../../config/ai-parishioners-data');
const { computePewSeatWorldCoords, getFloorElevationAt } = require('./seat-finder');
const { createAiParishionerDirector } = require('./bot-manager');

/**
 * Factory function creating the AI Parishioners Domain System.
 *
 * @param {object} [deps] - Optional director dependencies; if `io` and `state` are provided,
 *   returns a live director instance alongside domain helpers.
 * @returns {object} AI Parishioner system API
 */
function createAiParishionerSystem(deps = {}) {
  const baseApi = {
    AI_PROFILES,
    computePewSeatWorldCoords,
    getFloorElevationAt,
    createAiParishionerDirector
  };
  if (deps && deps.io && deps.state) {
    return {
      ...baseApi,
      ...createAiParishionerDirector(deps)
    };
  }
  return baseApi;
}

module.exports = {
  createAiParishionerSystem,
  createAiParishionerDirector,
  AI_PROFILES,
  computePewSeatWorldCoords,
  getFloorElevationAt
};
