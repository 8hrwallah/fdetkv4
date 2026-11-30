# Scramjet

Scramjet is the default proxy engine, and Google is the default search engine. The next visit migrates older DuckDuckGo defaults to Google while preserving a saved Google or Brave choice and the selected proxy engine; later Settings choices are preserved. Ultraviolet remains available as an explicitly selected alternative. The UI loads Scramjet's runtime, controller, worker, libcurl transport, and WASM asset from the local origin. `/scramjet-sw.js` controls the controller's root scope, and the controller uses the local `/wisp/` WebSocket endpoint (`wss:` when the app itself is HTTPS).

The runtime and rewrite pipeline come from the pinned `@mercuryworkshop/scramjet` `3.0.0-alpha.1` and `@mercuryworkshop/scramjet-controller` `0.2.0-alpha.1` packages. The controller package's bundled runtime-version check matches the installed Scramjet version. Runtime, controller, WASM, and worker URLs carry versioned cache keys so clients do not keep the previously cached bundles after an upgrade. The application configures the controller and includes a narrowly scoped hook that supplies an empty body for body-less POST requests to `googlevideo.com`; this is not a general YouTube compatibility guarantee. The application does not reimplement Scramjet's HTML, CSS, JavaScript, or DOM rewriting.

The libcurl transport uses its package defaults for concurrent connections instead of overriding them with a high per-host limit. This avoids multiplying connection and memory pressure during media playback; no 1080p playback benchmark is available, so this is not a claim of improved video performance.

## Requirements and limitations

- Use HTTPS (or localhost) so workers and secure WebSockets are available.
- The host must permit WebSocket upgrades to `/wisp/`. Reverse proxies must forward upgrade headers and use TLS consistently. The Vite preview proxies `/wisp/` and `/bare/` to the API server; run the API Server workflow alongside the web preview.
- Some sites use DRM, hardware-backed media, strict embedding policies, private APIs, or server-side bot/access controls that cannot be fixed by client-side rewriting.
- The service worker catches route failures and returns HTTP 502. Check the browser console and server logs for the underlying failure.
- Scramjet is an upstream experimental engine; test the sites and browser versions relevant to your deployment before relying on it.
