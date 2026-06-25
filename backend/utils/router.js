/**
 * Custom HTTP router for Node.js built-in http module.
 * Supports path parameters, middleware chains, and method routing.
 */

class Router {
  constructor() {
    /** @type {Array<{method: string, pattern: RegExp, paramNames: string[], handlers: Function[]}>} */
    this.routes = [];
  }

  /**
   * Register a route with handler chain (middleware + final handler).
   */
  add(method, path, ...handlers) {
    const paramNames = [];
    const patternStr = path
      .replace(/\//g, '\\/')
      .replace(/:([a-zA-Z_][a-zA-Z0-9_]*)/g, (_, name) => {
        paramNames.push(name);
        return '([^/]+)';
      });

    this.routes.push({
      method: method.toUpperCase(),
      pattern: new RegExp(`^${patternStr}$`),
      paramNames,
      handlers,
    });
  }

  get(path, ...handlers) { this.add('GET', path, ...handlers); }
  post(path, ...handlers) { this.add('POST', path, ...handlers); }
  put(path, ...handlers) { this.add('PUT', path, ...handlers); }
  delete(path, ...handlers) { this.add('DELETE', path, ...handlers); }

  /**
   * Match incoming request to a registered route.
   */
  match(method, pathname) {
    for (const route of this.routes) {
      if (route.method !== method.toUpperCase()) continue;
      const match = pathname.match(route.pattern);
      if (!match) continue;

      const params = {};
      route.paramNames.forEach((name, index) => {
        params[name] = match[index + 1];
      });

      return { handlers: route.handlers, params };
    }
    return null;
  }

  /**
   * Execute handler chain sequentially.
   * Stops when response is sent (writableEnded).
   */
  async runHandlers(req, res, handlers, index = 0) {
    if (index >= handlers.length || res.writableEnded) return;

    const handler = handlers[index];

    try {
      await handler(req, res);

      if (!res.writableEnded) {
        await this.runHandlers(req, res, handlers, index + 1);
      }
    } catch (error) {
      if (!res.writableEnded) {
        const { sendError } = require('./helpers');
        sendError(res, error.statusCode || 500, error.message || 'Internal server error');
      }
    }
  }
}

module.exports = Router;
