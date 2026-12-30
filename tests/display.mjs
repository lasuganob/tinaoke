import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { setTimeout as delay } from "node:timers/promises";

// Node 24 strips TypeScript types. Resolve the same local aliases as Next.
registerHooks({
  resolve(name, context, next) {
    if (name.startsWith("@/")) {
      return { shortCircuit: true, url: new URL("../src/" + name.slice(2) + ".ts", import.meta.url).href };
    }
    if (name.startsWith(".") && context.parentURL?.endsWith(".ts") && !name.endsWith(".ts")) {
      return next(name + ".ts", context);
    }
    return next(name, context);
  },
});

const { connectDisplay } = await import("../src/features/display/executor.ts");
let prepared = false;
const attempt = crypto.randomUUID();
const state = {
  room: "Test", ready: false, current: null, next: null, reason: null,
  video: null, type: null, deadline: null,
  context: { epoch: "1", generation: "1", phase: "IDLE", command: null, attempt: null },
};
const calls = [];
const listeners = new Map();
const events = {
  addEventListener(key, cb) { listeners.set(key, cb); },
  removeEventListener(key) { listeners.delete(key); },
};
let destroyed = 0;
let callbacks;
let claimed = false;
let revoked = false;
let loads = 0;
Object.defineProperty(globalThis, "sessionStorage", { value: { setItem() {}, getItem() { return null; } } });
globalThis.location = { hash: "", protocol: "https:", pathname: "/room/ABC234/display", origin: "https://example.test" };
globalThis.history = { replaceState() { location.hash = ""; } };
globalThis.document = { ...events, createElement: () => ({}) };
const sounds = [];
const param = {
  setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
};
class FakeAudioContext {
  currentTime = 0;
  state = "running";
  createGain() {
    return { gain: param, connect() {}, disconnect() {} };
  }
  createOscillator() {
    return {
      frequency: param, connect: gain => gain,
      start() { sounds.push(destroyed); }, stop() {},
    };
  }
  async close() {}
}
globalThis.AudioContext = FakeAudioContext;
globalThis.window = {
  AudioContext: FakeAudioContext,
  ...events, setTimeout, setInterval,
  YT: { Player: class {
    constructor(element, config) {
      loads++;
      callbacks = config.events;
      assert.equal(config.playerVars.controls, 0);
      assert.equal(config.playerVars.disablekb, 1);
      assert.equal(config.playerVars.playsinline, 1);
    }
    playVideo() { callbacks.onStateChange({ data: 1 }); }
    pauseVideo() { callbacks.onStateChange({ data: 2 }); }
    destroy() { destroyed++; }
  } },
};
globalThis.fetch = async (url, init) => {
  assert.equal(url, "/api/display");
  const body = JSON.parse(init.body);
  const { action } = body;
  calls.push(action);
  if (revoked) return new Response(null, { status: 403 });
  assert.ok(!body.token);
  if (action === "REQUEST") {
    if (!prepared) {
      prepared = true;
      return Response.json({status:"prepared"});
    }
    return Response.json({status:"pending",created:new Date().toISOString()});
  }
  if (action === "STATUS") {
    claimed = true;
    return Response.json({status:"approved"});
  }
  assert.ok(claimed);
  if (action === "POLL") return Response.json({
    ...state, serverTime: new Date().toISOString(), leaseExpires: new Date(Date.now()+30000).toISOString(),
  });
  assert.deepEqual(body.context, state.context);
  if (action === "ENDED") {
    state.context.phase = "SCORING";
    state.context.generation = String(Number(state.context.generation)+1);
    state.current = { name: "Singer", color: "pink", title: "Song", score: 92 };
    state.deadline = new Date(Date.now()+5000).toISOString();
  } else if (action === "READY") state.ready = true;
  else {
    state.type = state.video = state.context.command = null;
    state.context.phase = action === "CLEARED" ? "IDLE" : action;
  }
  return Response.json({ ok: true });
};

let view;
const executor = connectDisplay("ABC234", { replaceChildren() {} }, v => { view = v; });
async function waitFor(condition) {
  for (let step=0;step<100;step++) {
    if (condition()) return;
    await delay(30);
  }
  assert.fail("Timed out waiting for display: " + calls.join(","));
}
function command(type, phase) {
  state.type = type;
  state.context.phase = phase;
  state.context.command = crypto.randomUUID();
  listeners.get("online")();
}
try {
  await waitFor(() => view?.pending);
  assert.equal(view.data,undefined);
  assert.equal(loads,0);
  assert.deepEqual(calls,["REQUEST","REQUEST"]);
  listeners.get("online")();
  await waitFor(() => state.ready);
  state.context.attempt = attempt;
  state.video = "01234567890";
  command("LOAD", "LOADING");
  await waitFor(() => loads === 1);
  listeners.get("online")();
  await delay(100);
  assert.equal(loads,1);
  callbacks.onStateChange({ data: 1 });
  await waitFor(() => calls.includes("PLAYING"));
  callbacks.onStateChange({ data: 3 });
  await waitFor(() => view.data?.context.phase === "BUFFERING");
  callbacks.onStateChange({ data: 1 });
  await waitFor(() => view.data?.context.phase === "PLAYING");
  assert.equal(loads,1);
  assert.equal(destroyed,0);
  assert.ok(!calls.includes("ENDED"));
  command("PAUSE","PLAYING");
  await waitFor(() => view.data?.context.phase === "PAUSED");
  command("RESUME","PAUSED");
  await waitFor(() => view.data?.context.phase === "PLAYING");
  assert.equal(loads,1);
  state.context.generation = "2";
  state.context.attempt = null;
  command("CLEAR","CLEARING");
  await waitFor(() => calls.includes("CLEARED"));
  assert.equal(destroyed,1);
  callbacks.onStateChange({ data: 0 });
  await delay(100);
  assert.ok(!calls.includes("ENDED"));
  listeners.get("pointerdown")();
  for (const enabled of [true, false]) {
    state.soundEnabled = enabled;
    state.context.attempt = crypto.randomUUID();
    state.video = "01234567890";
    state.deadline = null;
    command("LOAD", "LOADING");
    await waitFor(() => view.data?.context.phase === "LOADING");
    callbacks.onStateChange({ data: 1 });
    await waitFor(() => view.data?.context.phase === "PLAYING");
    callbacks.onStateChange({ data: 0 });
    await waitFor(() => view.data?.context.phase === "SCORING");
    assert.equal(view.data.current.score,92);
    assert.ok(view.remaining > 0 && view.remaining <= 5);
    const polls = calls.length;
    listeners.get("online")();
    await waitFor(() => calls.length > polls);
    assert.deepEqual(sounds,[2,2,2,2], "one sparkle after teardown, no replay on poll or muted song");
  }
  revoked = true;
  listeners.get("online")();
  await waitFor(() => view.terminal);
  assert.ok(!view.data);
  let attempts = 0;
  globalThis.fetch = async () => {
    attempts++;
    return Response.json({reason:"RPC_UNAVAILABLE"},{status:503});
  };
  let failed;
  const unavailable = connectDisplay("ABC234",{replaceChildren(){}},v=>{failed=v;});
  try {
    await waitFor(() => failed?.message?.includes("0012"));
    listeners.get("online")();
    await waitFor(() => attempts===2);
    listeners.get("online")();
    await waitFor(() => failed.terminal);
    assert.equal(attempts,3);
    assert.match(failed.message,/schema cache/);
  } finally { unavailable.stop(); }
  console.log("TV executor simulation passed");
} finally { executor.stop(); }
