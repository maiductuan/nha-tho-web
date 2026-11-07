/**
 * Zero-dependency streaming HTTP Brotli/Gzip response compression middleware
 * for HTML, CSS, JS, JSON, SVG, XML, and CSV responses exceeding 1 KB.
 *
 * @module src/http/compression-middleware
 */
'use strict';

const zlib = require('zlib');
const {
  COMPRESSIBLE_CONTENT_TYPE_RE,
  HTTP_COMPRESSION_MIN_BYTES,
  BROTLI_QUALITY_LEVEL,
  GZIP_COMPRESSION_LEVEL,
  HTTP_STATUS
} = require('../config/server-constants');

/**
 * Determines which compression encoding ('br' or 'gzip') the client accepts.
 * Returns an empty string if the request should bypass compression.
 *
 * @param {import('express').Request} req - Express request
 * @returns {string} 'br', 'gzip', or ''
 */
function selectAcceptedEncoding(req) {
  if (req.method === 'HEAD' || req.headers['x-no-compression'] || req.headers.range) {
    return '';
  }
  const accept = String(req.headers['accept-encoding'] || '');
  if (/\bbr\b/.test(accept)) return 'br';
  if (/\bgzip\b/.test(accept)) return 'gzip';
  return '';
}

/**
 * Appends `Accept-Encoding` to the response `Vary` header if not already present.
 *
 * @param {import('express').Response} res - Express response
 */
function appendVaryAcceptEncoding(res) {
  const prev = res.getHeader('Vary');
  if (!prev) {
    res.setHeader('Vary', 'Accept-Encoding');
    return;
  }
  const str = Array.isArray(prev) ? prev.join(', ') : String(prev);
  if (!/accept-encoding/i.test(str)) {
    res.setHeader('Vary', `${str}, Accept-Encoding`);
  }
}

/**
 * Checks whether the response headers and payload length qualify for compression.
 *
 * @param {import('express').Response} res - Express response
 * @param {number} statusCode - HTTP status code
 * @param {number|null} firstChunkLen - Byte length of the initial chunk (or null on streaming write)
 * @returns {boolean} True when response should be compressed
 */
function shouldCompressResponse(res, statusCode, firstChunkLen) {
  if (statusCode !== HTTP_STATUS.OK || res.getHeader('Content-Encoding')) {
    return false;
  }
  const cc = String(res.getHeader('Cache-Control') || '');
  const ct = String(res.getHeader('Content-Type') || '');
  if (/no-transform/i.test(cc) || !COMPRESSIBLE_CONTENT_TYPE_RE.test(ct)) {
    return false;
  }
  const cl = Number(res.getHeader('Content-Length'));
  if (Number.isFinite(cl) && cl > 0) {
    return cl >= HTTP_COMPRESSION_MIN_BYTES;
  }
  return firstChunkLen === null || firstChunkLen >= HTTP_COMPRESSION_MIN_BYTES;
}

/**
 * Removes any explicit `Content-Length` property from buffered `writeHead` arguments.
 *
 * @param {Array} pendingStatusArgs - Arguments captured by `writeHead` hook
 */
function stripPendingContentLength(pendingStatusArgs) {
  if (!Array.isArray(pendingStatusArgs) || pendingStatusArgs.length <= 1) return;
  const lastArg = pendingStatusArgs[pendingStatusArgs.length - 1];
  if (lastArg && typeof lastArg === 'object') {
    delete lastArg['Content-Length'];
    delete lastArg['content-length'];
  }
}

/**
 * Creates a configured Brotli or Gzip transform stream and wires backpressure events
 * to the underlying HTTP response methods.
 *
 * @param {string} encoding - 'br' or 'gzip'
 * @param {import('express').Response} res - Express response
 * @param {Function} origWrite - Original `res.write` bound method
 * @param {Function} origEnd - Original `res.end` bound method
 * @returns {import('zlib').BrotliCompress|import('zlib').Gzip} Active compressor stream
 */
function createBoundCompressor(encoding, res, origWrite, origEnd) {
  const compressor =
    encoding === 'br'
      ? zlib.createBrotliCompress({
          params: { [zlib.constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY_LEVEL }
        })
      : zlib.createGzip({ level: GZIP_COMPRESSION_LEVEL });

  compressor.on('data', (chunk) => {
    if (!origWrite(chunk)) compressor.pause();
  });
  res.on('drain', () => {
    compressor.resume();
  });
  compressor.on('drain', () => {
    res.emit('drain');
  });
  compressor.on('end', () => {
    origEnd();
  });
  compressor.on('error', () => {
    try {
      origEnd();
    } catch (_err) {
      /* Ignore secondary stream close errors */
    }
  });
  return compressor;
}

/**
 * Evaluates response headers on the first write/end call and initializes the
 * compressor stream if the payload qualifies.
 *
 * @param {object} ctx - Per-response compression context
 * @param {number|null} firstChunkLen - Length of first chunk or null
 */
function decideResponseCompression(ctx, firstChunkLen) {
  if (ctx.decided) return;
  ctx.decided = true;

  const statusCode = ctx.pendingStatusArgs ? ctx.pendingStatusArgs[0] : ctx.res.statusCode;
  if (!shouldCompressResponse(ctx.res, statusCode, firstChunkLen)) {
    if (ctx.pendingStatusArgs) {
      ctx.origWriteHead(...ctx.pendingStatusArgs);
      ctx.pendingStatusArgs = null;
    }
    return;
  }

  appendVaryAcceptEncoding(ctx.res);
  ctx.res.removeHeader('Content-Length');
  ctx.res.setHeader('Content-Encoding', ctx.encoding);

  if (ctx.pendingStatusArgs) {
    stripPendingContentLength(ctx.pendingStatusArgs);
    ctx.origWriteHead(...ctx.pendingStatusArgs);
    ctx.pendingStatusArgs = null;
  }

  ctx.compressor = createBoundCompressor(ctx.encoding, ctx.res, ctx.origWrite, ctx.origEnd);
}

/**
 * Converts a chunk argument passed to `res.write` or `res.end` into a Buffer.
 *
 * @param {Buffer|string|Function|null|undefined} chunk - Outgoing response chunk
 * @param {string|Function} [encoding] - Optional character encoding
 * @returns {Buffer|null} Normalized buffer or null
 */
function toChunkBuffer(chunk, encoding) {
  if (chunk === undefined || chunk === null || typeof chunk === 'function') {
    return null;
  }
  if (Buffer.isBuffer(chunk)) {
    return chunk;
  }
  const enc = typeof encoding === 'string' ? encoding : undefined;
  return Buffer.from(chunk, enc);
}

/**
 * Resolves the optional completion callback passed to `res.end(chunk, encoding, cb)`.
 *
 * @param {any} chunk - First argument to `res.end`
 * @param {any} encoding - Second argument to `res.end`
 * @param {any} cb - Third argument to `res.end`
 * @returns {Function|undefined} Completion callback if present
 */
function resolveEndCallback(chunk, encoding, cb) {
  if (typeof chunk === 'function') return chunk;
  if (typeof encoding === 'function') return encoding;
  return typeof cb === 'function' ? cb : undefined;
}

/**
 * Creates the Express HTTP compression middleware.
 *
 * @returns {import('express').RequestHandler} Express middleware function
 */
function createHttpCompressionMiddleware() {
  return (req, res, next) => {
    const encoding = selectAcceptedEncoding(req);
    if (!encoding) return next();

    const ctx = {
      res,
      encoding,
      origWrite: res.write.bind(res),
      origEnd: res.end.bind(res),
      origWriteHead: res.writeHead.bind(res),
      decided: false,
      compressor: null,
      pendingStatusArgs: null
    };

    res.writeHead = function writeHeadHook(...args) {
      if (!ctx.decided) {
        ctx.pendingStatusArgs = args;
        return res;
      }
      return ctx.origWriteHead(...args);
    };

    res.write = function writeHook(chunk, chunkEnc, cb) {
      const buf = toChunkBuffer(chunk, chunkEnc);
      if (!ctx.decided) decideResponseCompression(ctx, null);
      if (!ctx.compressor) return ctx.origWrite(chunk, chunkEnc, cb);
      return buf ? ctx.compressor.write(buf, cb) : true;
    };

    res.end = function endHook(chunk, chunkEnc, cb) {
      const buf = toChunkBuffer(chunk, chunkEnc);
      const finalCb = resolveEndCallback(chunk, chunkEnc, cb);
      if (!ctx.decided) decideResponseCompression(ctx, buf ? buf.length : 0);
      if (!ctx.compressor) return ctx.origEnd(chunk, chunkEnc, cb);
      if (finalCb) res.once('finish', finalCb);
      if (buf) ctx.compressor.end(buf);
      else ctx.compressor.end();
      return res;
    };

    return next();
  };
}

module.exports = {
  createHttpCompressionMiddleware
};
