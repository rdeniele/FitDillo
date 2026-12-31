const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);
// Leave CPU headroom for native compilation and other desktop applications.
config.maxWorkers = 2;

// expo-sqlite on web runs SQLite as WebAssembly inside a worker. Web is a development
// verification target only (see docs/DECISIONS.md), but it runs the same SQL as Android.
config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
