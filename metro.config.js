// @ts-check
/**
 * Expo Web → proxy /api & /uploads vers Symfony local (TLS).
 * Même principe que GLOBAL-FRONT vite.config (target https + secure:false) :
 * le navigateur reste sur http://localhost:8081 (pas de CORS 307 ni cert invalide).
 */
const { getDefaultConfig } = require('expo/metro-config');
const { createProxyMiddleware } = require('http-proxy-middleware');

const config = getDefaultConfig(__dirname);

const API_PROXY_TARGET = (
  process.env.EXPO_METRO_API_PROXY_TARGET ||
  process.env.EXPO_PUBLIC_METRO_API_PROXY_TARGET ||
  'https://127.0.0.1:8001'
).replace(/\/$/, '');

const apiProxy = createProxyMiddleware({
  target: API_PROXY_TARGET,
  changeOrigin: true,
  secure: false,
  pathFilter: (pathname) =>
    pathname.startsWith('/api') ||
    pathname.startsWith('/uploads') ||
    pathname.startsWith('/sitemap'),
  on: {
    error(err, _req, res) {
      console.error('[metro-api-proxy]', err?.message || err);
      if (res && !res.headersSent && typeof res.writeHead === 'function') {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            success: false,
            message: `Proxy API indisponible (${API_PROXY_TARGET}). Symfony sur :8001 ?`,
          }),
        );
      }
    },
  },
});

const previousEnhance = config.server?.enhanceMiddleware;

config.server = {
  ...config.server,
  enhanceMiddleware: (middleware, server) => {
    const metroMiddleware =
      typeof previousEnhance === 'function' ? previousEnhance(middleware, server) : middleware;

    return (req, res, next) => {
      const url = req.url || '';
      const pathOnly = url.split('?')[0] || '';
      if (
        pathOnly.startsWith('/api') ||
        pathOnly.startsWith('/uploads') ||
        pathOnly.startsWith('/sitemap')
      ) {
        return apiProxy(req, res, next);
      }
      return metroMiddleware(req, res, next);
    };
  },
};

module.exports = config;
