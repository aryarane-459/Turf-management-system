/**
 * Turf Booking System — Main Server
 *
 * Pure Node.js HTTP server with custom routing.
 * Serves the frontend statically and handles API requests.
 */

require('dotenv').config();

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const connectDB = require('./config/db');
const Router = require('./utils/router');
const { parseBody, sendError, sendJSON, parseQuery, serveStatic } = require('./utils/helpers');

// Import route modules
const authRoutes = require('./routes/authRoutes');
const turfRoutes = require('./routes/turfRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const adminRoutes = require('./routes/adminRoutes');
const aiRoutes = require('./routes/aiRoutes');

// Merge all route routers into one master router
const masterRouter = new Router();

/**
 * Register routes from a sub-router into the master router.
 * @param {Router} subRouter
 */
const mergeRoutes = (subRouter) => {
  masterRouter.routes.push(...subRouter.routes);
};

mergeRoutes(authRoutes);
mergeRoutes(turfRoutes);
mergeRoutes(bookingRoutes);
mergeRoutes(adminRoutes);
mergeRoutes(aiRoutes);

// Frontend directory path
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

// Clean route URL mapping table
const ROUTE_MAP = {
  '/': 'login.html',
  '/home': 'index.html',
  '/login': 'login.html',
  '/signup': 'login.html',
  '/turfs': 'turfs.html',
  '/my-bookings': 'my-bookings.html',
  '/account': 'account.html',
  '/admin': 'admin-dashboard.html',
  '/admin/bookings': 'admin-bookings.html',
  '/admin/users': 'admin-users.html',
  '/admin/turfs': 'admin-turfs.html',
  '/admin/analytics': 'admin-analytics.html',
};

/**
 * Serve a static file from the frontend directory.
 * @param {import('http').ServerResponse} res
 * @param {string} filePath
 */
const serveFrontendFile = (res, filePath) => {
  const resolved = path.resolve(filePath);

  // Security: prevent directory traversal
  if (!resolved.startsWith(path.resolve(FRONTEND_DIR))) {
    sendError(res, 403, 'Forbidden');
    return;
  }

  fs.readFile(resolved, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        // SPA fallback — serve index.html for unknown routes
        fs.readFile(path.join(FRONTEND_DIR, 'index.html'), (err2, indexContent) => {
          if (err2) {
            sendError(res, 404, 'Page not found');
          } else {
            serveStatic(res, 'index.html', indexContent);
          }
        });
      } else {
        sendError(res, 500, 'Server error');
      }
      return;
    }

    serveStatic(res, resolved, content);
  });
};

/**
 * Main request handler.
 */
const requestHandler = async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = parsedUrl.pathname;
  const method = req.method.toUpperCase();

  // Handle CORS preflight
  if (method === 'OPTIONS') {
    sendJSON(res, 204, {});
    return;
  }

  // Parse request body for POST/PUT requests
  if (['POST', 'PUT', 'PATCH'].includes(method)) {
    try {
      req.body = await parseBody(req);
    } catch (error) {
      sendError(res, 400, error.message);
      return;
    }
  }

  // Parse query parameters
  req.query = parseQuery(req.url);

  // Parse Authorization header
  req.headers = req.headers || {};

  // ─── API Routes ───────────────────────────────────────────────────
  if (pathname.startsWith('/api/')) {
    const match = masterRouter.match(method, pathname);

    if (match) {
      req.params = match.params;
      await masterRouter.runHandlers(req, res, match.handlers);
      return;
    }

    sendError(res, 404, `API route not found: ${method} ${pathname}`);
    return;
  }

  // ─── Static & Clean SPA Route Serving ──────────────────────────────
  let filePath;

  if (ROUTE_MAP[pathname]) {
    filePath = path.join(FRONTEND_DIR, ROUTE_MAP[pathname]);
  } else if (pathname.startsWith('/turf/')) {
    filePath = path.join(FRONTEND_DIR, 'turf-details.html');
  } else if (pathname.startsWith('/booking/') && pathname !== '/booking.html') {
    filePath = path.join(FRONTEND_DIR, 'booking-confirmation.html');
  } else if (pathname === '/' || pathname === '') {
    filePath = path.join(FRONTEND_DIR, 'index.html');
  } else {
    filePath = path.join(FRONTEND_DIR, pathname);
  }

  serveFrontendFile(res, filePath);
};

// Create and start the HTTP server
const PORT = process.env.PORT || 3000;

const startServer = async () => {
  // Connect to MongoDB
  await connectDB();

  const server = http.createServer(requestHandler);

  server.listen(PORT, () => {
    console.log(`\n🏟️  Turf Booking System`);
    console.log(`   Server running at http://localhost:${PORT}`);
    console.log(`   API base: http://localhost:${PORT}/api`);
    console.log(`   Environment: ${process.env.NODE_ENV || 'development'}\n`);
  });

  // Graceful shutdown
  const shutdown = () => {
    console.log('\nShutting down server...');
    server.close(() => {
      console.log('Server closed.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
