import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { NextRequest } from "next/server.js";

registerHooks({
  resolve(name, context, next) {
    if (name === "next/server") return next("next/server.js",context);
    if (name.startsWith("@/")) {
      return { shortCircuit:true, url:new URL("../src/" + name.slice(2) + ".ts",import.meta.url).href };
    }
    return next(name,context);
  },
});

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://database.invalid";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-public";
process.env.SUPABASE_SECRET_KEY = "test-private";
let result;
const requests = [];
globalThis.fetch = async (url,options) => {
  assert.ok(String(url).startsWith("https://database.invalid/rest/v1/rpc/"));
  requests.push(JSON.parse(options.body));
  return Response.json(result, {status:result?.code ? 404 : 200});
};
const { POST } = await import("../src/app/api/display/route.ts");
const origin = "https://tv.example";
const instance = crypto.randomUUID();
async function send(action, cookie="", source=origin) {
  return POST(new NextRequest(origin+"/api/display",{
    method:"POST", headers:{origin:source,cookie,"content-type":"application/json","user-agent":"Android Chrome/123"},
    body:JSON.stringify({code:"ABC234",instance,action,heartbeat:true}),
  }));
}
assert.equal((await send("REQUEST","","https://elsewhere.example")).status,403);
assert.equal((await send("CLAIM")).status,400);
const start = await send("REQUEST");
assert.deepEqual(await start.json(),{status:"prepared"});
const proof = start.cookies.get("__Host-tv-request-ABC234");
assert.ok(proof.httpOnly && proof.secure && proof.sameSite === "strict");
assert.match(proof.value,/^[0-9a-f]{64}$/);
const cookie = proof.name+"="+proof.value;
assert.equal((await send("POLL",cookie)).status,403);
assert.equal(requests.length,0);
result={status:"pending",created:"2026-12-30T05:00:00Z"};
assert.deepEqual(await (await send("REQUEST",cookie)).json(),result);
assert.equal(requests[0].p_secret,proof.value);
assert.equal(requests[0].p_label,"Chrome on Android");
result={status:"approved",credential:"b".repeat(64)};
const grant=await send("STATUS",cookie);
assert.deepEqual(await grant.json(),{status:"approved"});
const active=grant.cookies.get("__Host-tv-ABC234-"+instance);
assert.equal(active.value,result.credential);
assert.ok(active.httpOnly && active.secure && active.sameSite==="strict");
assert.equal(grant.cookies.get(proof.name).value,"");
const resumed=await send("REQUEST",active.name+"="+active.value);
assert.deepEqual(await resumed.json(),{status:"resume"});
result={error:"Access denied"};
const rejected=await send("POLL",active.name+"="+active.value);
assert.equal(rejected.status,403);
assert.equal(rejected.cookies.get(active.name).value,"");
result={code:"PGRST202",message:"private database details"};
const missing=await send("REQUEST",cookie);
assert.equal(missing.status,503);
assert.deepEqual(await missing.json(),{reason:"RPC_UNAVAILABLE"});
console.log("TV request cookie and origin tests passed");
