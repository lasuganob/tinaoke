import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const origin = "https://example.test";
const events = {};
let online = false;
let requests = 0;
vm.runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
  URL, Response,
  self: {
    location: { origin },
    addEventListener(name, handler) { events[name] = handler; },
  },
  async fetch() {
    requests++;
    if (!online) throw new TypeError("offline");
    return new Response("server response", { status: 403 });
  },
});

function visit(path, method = "GET", mode = "navigate") {
  let result;
  events.fetch({
    request: { url: new URL(path, origin).href, method, mode },
    respondWith(value) { result = value; },
  });
  return result;
}

assert.equal(visit("/auth/callback?code=example"), undefined);
assert.equal(visit("/api/display"), undefined);
assert.equal(visit("/join", "POST"), undefined);
assert.equal(visit("/room/ABC123/home", "GET", "cors"), undefined);
assert.equal(visit("https://www.youtube.com/embed/example"), undefined);
assert.equal(requests, 0);
const offline = await visit("/room/ABC123/home");
assert.equal(offline.status, 503);
assert.equal(offline.headers.get("cache-control"), "no-store");
const html = await offline.text();
assert.match(html, /Try again/);
assert.doesNotMatch(html, /ABC123/);
online = true;
const denied = await visit("/room/ABC123/home");
assert.equal(denied.status, 403);
assert.equal(await denied.text(), "server response");
assert.equal(requests, 2);
console.log("PWA navigation tests passed");
