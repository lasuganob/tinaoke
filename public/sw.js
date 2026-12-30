// Only handle document navigations. Never cache room state or replay commands.
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || /^\/(api|auth|_next)\//.test(url.pathname)) return;

  event.respondWith(fetch(request).catch(() => new Response(
    `<!doctype html>
    <html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Tinaoke | Connection lost</title>
    <style>
      body{margin:0;min-height:100svh;display:grid;place-items:center;background:#0d0d12;
        color:white;font:1rem/1.5 system-ui;text-align:center}
      main{padding:2rem;max-width:24rem}strong{color:#c4b5fd}
      p{color:#d1d1de}a{display:inline-block;padding:.8rem 2rem;background:#6d28d9;
        color:white;border-radius:.75rem;text-decoration:none;font-weight:600}
    </style></head><body><main><strong>Tinaoke</strong><h1>Connection lost</h1>
    <p>Reconnect to the internet to see the latest queue and use playback controls.</p>
    <a href="">Try again</a></main></body></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  )));
});
