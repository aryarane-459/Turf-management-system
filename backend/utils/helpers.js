/**
 * Utility helpers for request/response handling.
 */

const { URL } = require('url');

/**
 * Parse JSON body from incoming request.
 * @param {import('http').IncomingMessage} req
 * @returns {Promise<object>}
 */
const parseBody = (req) => {
  return new Promise((resolve, reject) => {
    let body = '';

    req.on('data', (chunk) => {
      body += chunk.toString();

      // Prevent oversized payloads (1MB limit)
      if (body.length > 1e6) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });

    req.on('end', () => {
      if (!body) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });

    req.on('error', reject);
  });
};

/**
 * Send a JSON response with status code.
 * @param {import('http').ServerResponse} res
 * @param {number} statusCode
 * @param {object} data
 */
const sendJSON = (res, statusCode, data) => {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(JSON.stringify(data));
};

/**
 * Send an error response.
 * @param {import('http').ServerResponse} res
 * @param {number} statusCode
 * @param {string} message
 * @param {object} [errors]
 */
const sendError = (res, statusCode, message, errors = null) => {
  const payload = { success: false, message };
  if (errors) payload.errors = errors;
  sendJSON(res, statusCode, payload);
};

/**
 * Send a success response.
 * @param {import('http').ServerResponse} res
 * @param {number} statusCode
 * @param {string} message
 * @param {object} [data]
 */
const sendSuccess = (res, statusCode, message, data = null) => {
  const payload = { success: true, message };
  if (data !== null) payload.data = data;
  sendJSON(res, statusCode, payload);
};

/**
 * Parse query string from URL.
 * @param {string} url
 * @returns {object}
 */
const parseQuery = (url) => {
  const parsed = new URL(url, 'http://localhost');
  const query = {};
  parsed.searchParams.forEach((value, key) => {
    query[key] = value;
  });
  return query;
};

/**
 * Normalize date to start of day (UTC).
 * @param {string|Date} dateInput
 * @returns {Date}
 */
const normalizeDate = (dateInput) => {
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) {
    throw new Error('Invalid date');
  }
  date.setUTCHours(0, 0, 0, 0);
  return date;
};

/**
 * Convert HH:MM time string to minutes since midnight.
 * @param {string} time
 * @returns {number}
 */
const timeToMinutes = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

/**
 * Convert minutes since midnight to HH:MM string.
 * @param {number} minutes
 * @returns {string}
 */
const minutesToTime = (minutes) => {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

/**
 * Add hours to an HH:MM time string.
 * @param {string} startTime
 * @param {number} hours
 * @returns {string}
 */
const addHoursToTime = (startTime, hours) => {
  return minutesToTime(timeToMinutes(startTime) + hours * 60);
};

/**
 * Validate that endTime is after startTime.
 * @param {string} startTime
 * @param {string} endTime
 * @returns {boolean}
 */
const isValidTimeRange = (startTime, endTime) => {
  return timeToMinutes(endTime) > timeToMinutes(startTime);
};

/**
 * Check if a string is a valid MongoDB ObjectId.
 * @param {string} id
 * @returns {boolean}
 */
const isValidObjectId = (id) => {
  return /^[a-fA-F0-9]{24}$/.test(id);
};

/**
 * Serve a static file with correct content type.
 * @param {import('http').ServerResponse} res
 * @param {string} filePath
 * @param {Buffer} content
 */
const serveStatic = (res, filePath, content) => {
  const ext = filePath.split('.').pop().toLowerCase();
  const mimeTypes = {
    html: 'text/html',
    css: 'text/css',
    js: 'application/javascript',
    json: 'application/json',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    ico: 'image/x-icon',
    woff: 'font/woff',
    woff2: 'font/woff2',
  };

  res.writeHead(200, {
    'Content-Type': mimeTypes[ext] || 'application/octet-stream',
  });
  res.end(content);
};

module.exports = {
  parseBody,
  sendJSON,
  sendError,
  sendSuccess,
  parseQuery,
  normalizeDate,
  timeToMinutes,
  minutesToTime,
  addHoursToTime,
  isValidTimeRange,
  isValidObjectId,
  serveStatic,
};
