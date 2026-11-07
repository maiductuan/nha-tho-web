/**
 * Public HTML entry routes (`/`, `/vao-nha-tho`, `/play`) and static asset
 * serving middleware with fine-grained Cache-Control policies.
 *
 * @module src/http/routes/public-routes
 */
'use strict';

const path = require('path');
const express = require('express');
const {
  PUBLIC_DIR,
  VENDOR_THREE_DIR
} = require('../../config/server-constants');

/**
 * Applies content-type specific `Cache-Control` headers for static files in `public/`.
 *
 * @param {import('express').Response} res - Express response
 * @param {string} filePath - Resolved static file path
 */
function applyPublicStaticHeaders(res, filePath) {
  if (/\.(png|jpe?g|webp|avif|gif|svg|ico)$/i.test(filePath)) {
    res.setHeader('Cache-Control', 'public, max-age=604800');
    return;
  }
  if (/\.(mp3|ogg|wav|m4a)$/i.test(filePath)) {
    res.setHeader('Cache-Control', 'public, max-age=604800');
    return;
  }
  if (/\.html$/i.test(filePath) || /tracks\.json$/i.test(filePath)) {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    return;
  }
  if (/(sitemap\.xml|robots\.txt|site\.webmanifest)$/i.test(filePath)) {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return;
  }
  if (/\.(css|js)$/i.test(filePath)) {
    const hasVersionTag = Boolean(res.req && res.req.query && res.req.query.v);
    res.setHeader(
      'Cache-Control',
      hasVersionTag ? 'public, max-age=86400' : 'no-cache, must-revalidate'
    );
  }
}

/**
 * Serves the SEO landing page at `GET /`.
 *
 * @param {import('express').Request} _req - Express request
 * @param {import('express').Response} res - Express response
 */
function handleGetLandingPage(_req, res) {
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  res.sendFile(path.join(PUBLIC_DIR, 'landing.html'));
}

/**
 * Serves the 3D Cathedral multiplayer web world at `GET /vao-nha-tho` and `GET /play`.
 *
 * @param {import('express').Request} _req - Express request
 * @param {import('express').Response} res - Express response
 */
function handleGetCathedralWorldPage(_req, res) {
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
}

/**
 * Registers public HTML pages and static asset middlewares on the Express app.
 *
 * @param {import('express').Application} app - Express application
 */
function registerPublicRoutes(app) {
  app.get('/', handleGetLandingPage);
  app.get(['/vao-nha-tho', '/play'], handleGetCathedralWorldPage);
  app.use(
    '/vendor/three',
    express.static(VENDOR_THREE_DIR, {
      maxAge: '365d',
      immutable: true
    })
  );
  app.use(
    express.static(PUBLIC_DIR, {
      setHeaders: applyPublicStaticHeaders
    })
  );
}

module.exports = {
  applyPublicStaticHeaders,
  handleGetLandingPage,
  handleGetCathedralWorldPage,
  registerPublicRoutes
};
