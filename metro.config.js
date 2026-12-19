// Metro config: adds what expo-sqlite needs to run in a web browser
// (the .wasm database engine and cross-origin isolation headers).
// Native Android/iPhone builds are unaffected.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push('wasm', 'tflite'); // wasm: expo-sqlite on web; tflite: on-device food model

config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
