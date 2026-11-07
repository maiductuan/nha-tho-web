/**
 * Liturgical Lectionary, Congregational Hymn Randomizer, and 15-Step Holy Mass
 * Rites Builder service barrel.
 *
 * @module src/services/liturgy
 */
'use strict';

const {
  HYMN_TRACK_PROFILES,
  CONGREGATIONAL_HYMN_POOLS,
  PSALM_REFRAINS_BY_TRACK
} = require('../../config/liturgy-hymns-data');
const { FIRST_READINGS_POOL } = require('../../config/liturgy-readings-data');
const { LITURGY_SETS } = require('../../config/liturgy-sets-data');
const {
  hydrateMassRandomHistory,
  exportMassRandomHistory
} = require('./hymn-resolver');
const { buildMassSessionRites } = require('./mass-rites-builder');

/**
 * Factory returning the complete Liturgy & Holy Mass Rites subsystem interface.
 *
 * @returns {object} Liturgy System API
 */
function createLiturgySystem() {
  return {
    HYMN_TRACK_PROFILES,
    CONGREGATIONAL_HYMN_POOLS,
    PSALM_REFRAINS_BY_TRACK,
    FIRST_READINGS_POOL,
    LITURGY_SETS,
    hydrateMassRandomHistory,
    exportMassRandomHistory,
    buildMassSessionRites
  };
}

module.exports = {
  createLiturgySystem,
  HYMN_TRACK_PROFILES,
  CONGREGATIONAL_HYMN_POOLS,
  PSALM_REFRAINS_BY_TRACK,
  FIRST_READINGS_POOL,
  LITURGY_SETS,
  hydrateMassRandomHistory,
  exportMassRandomHistory,
  buildMassSessionRites
};
