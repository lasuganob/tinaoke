import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";

const { Client } = createRequire(import.meta.url)("pg");

// Dedicated local test cluster only. Never use the application's Supabase URL.
const connections = [];
async function connect(database) {
  const client = new Client({ host: "127.0.0.1", port: 55947, user: "postgres", database });
  await client.connect();
  connections.push(client);
  return client;
}
async function test() {
  const admin = await connect("postgres");
  const db = "queue_" + randomUUID().replaceAll("-", "");
  await admin.query("create database " + db);
  for (const role of ["anon", "authenticated", "service_role"]) {
    if (!(await admin.query("select 1 from pg_roles where rolname=$1", [role])).rowCount)
      await admin.query("create role " + role);
  }
  const c = await connect(db);
  const path = import.meta.dirname + "/../migrations/";

  await c.query("create schema auth; create function auth.uid() returns uuid language sql as $$ select current_setting('test.actor')::uuid $$;");
  await c.query("create publication supabase_realtime");
  for (const n of [1, 2, 3, 7, 8, 9, 10, 11, 12, 13, 14, 15]) {
    const file = readdirSync(path).find(name => name.startsWith("202612300000" + String(n).padStart(2,"0") + "_"));
    // Standalone PostgreSQL has no Supabase Auth schema.
    await c.query(readFileSync(path + file, "utf8").replace("references auth.users(id) on delete set null", ""));
  }
  await c.query(`
    create function app_private.resolve_any_identity() returns uuid language sql as
      $$ select current_setting('test.actor')::uuid $$;
    set search_path=app_private, public;
    insert into media_catalog(video_id,title,refresh_due_at,expires_at,availability)
      select lpad(i::text,11,'0'),'Same title',now()+interval '1 day',now()+interval '2 days','available'
      from generate_series(1,30) i;
  `);
  const [owner, singer] = (await c.query("insert into identities(auth_user_id) values(null),(null) returning id")).rows;
  await c.query("insert into rooms(owner_identity_id,code,name) values($1,'ABC234','Test')",[owner.id]);
  for (const [actor,name] of [[owner,"Ali"],[singer,"Bo"]]) {
    await c.query("insert into room_name_claims(room_id,name_key,identity_id) select id,$1,$2 from rooms",[name,actor.id]);
    await c.query("insert into room_members(room_id,identity_id,display_name,name_key,color_key) select id,$1,$2,$2,'pink' from rooms",[actor.id,name]);
  }
  async function session(actor) {
    const client = await connect(db);
    await client.query("select set_config('test.actor',$1,false)",[actor.id]);
    await client.query("set role authenticated");
    return async (action="read", {request=randomUUID(),video,challenge,target,order,version}={}) =>
      (await client.query("select public.room_queue('ABC234',$1,$2,$3,$4,$5,$6,$7) as result",
        [action,request,video && String(video).padStart(11,"0"),challenge,target,order,version])).rows[0].result;
  }
  const host = await session(owner), a = await session(singer), b = await session(singer);
  const req = {video:1,request:randomUUID()};
  const [first,replay] = await Promise.all([a("normal",req),b("normal",req)]);
  assert.ok(first.id);
  assert.deepEqual(first,replay);
  assert.ok((await a("normal",{...req,video:2})).error);
  const warn = await a("priority",{video:1});
  assert.ok(warn.challenge);
  await c.query("update duplicate_challenges set created_at=now()-interval '3 minutes', expires_at=now()-interval '1 minute'");
  const expired = await a("priority",{video:1,challenge:warn.challenge});
  assert.ok(expired.challenge && expired.challenge !== warn.challenge);
  const second = await host("normal",{video:2});
  assert.equal(second.position,2);
  const fresh = await a("priority",{video:1,challenge:expired.challenge});
  assert.ok(fresh.challenge && fresh.challenge !== expired.challenge);
  assert.equal((await a("priority",{video:1,challenge:fresh.challenge})).position,1);
  assert.ok((await a("cancel",{target:second.id})).error);
  for (let video=3; video<=22; video++) assert.ok((await a("normal",{video})).ok);
  const before = await host();
  const order = before.songs.map(s=>s.id).reverse();
  assert.ok((await a("reorder",{version:before.version,order})).error);
  assert.ok((await a("move",{target:second.id})).error);
  assert.ok((await host("reorder",{version:before.version,order:[...order.slice(1),order[1]]})).error);
  assert.ok((await host("reorder",{version:before.version,order})).ok);
  const snapshot = await host();
  assert.deepEqual(snapshot.songs.map(s=>s.id),order);
  const [move,append,reorder] = await Promise.all([
    a("move",{target:first.id}),b("normal",{video:23}),
    host("reorder",{version:snapshot.version,order:order.reverse()}),
  ]);
  assert.ok(move.ok && append.ok && (reorder.ok || reorder.error.includes("Queue changed")));
  assert.ok((await host("reorder",{version:snapshot.version,order})).error);
  const after = await host();
  assert.equal(after.songs[0].id,first.id);
  assert.equal(after.songs.length,24);
  assert.deepEqual(after.songs.map(s=>s.position),Array.from({length:24},(_,i)=>i+1));
  assert.ok((await host("cancel",{target:first.id})).ok);
  await c.query("update reservations set status='committed',position=null where position=1");
  await c.query("select normalize_pending_positions(id) from rooms");
  const locked = (await host()).songs[0];
  assert.ok((await host("cancel",{target:locked.id})).error);
  assert.ok((await host("move",{target:locked.id})).error);
  await a("priority",{video:24});
  assert.equal((await host()).songs[0].id,locked.id);

  // Simulated Auth subjects use their fixture identity UUIDs.
  await c.query("update identities set auth_user_id=id");
  const room = (await c.query("select id from rooms")).rows[0].id;
  const observer = await connect(db);
  await observer.query("set role authenticated");
  const sync = async (actor, tab = null) => {
    await observer.query("select set_config('test.actor',$1,false)", [actor]);
    return (await observer.query("select public.room_sync($1,$2) as result", [room,tab])).rows[0].result;
  };
  const visible = async () => (await observer.query("select * from public.room_notices")).rowCount;
  const stranger = randomUUID();
  await c.query("insert into identities(auth_user_id) values($1)",[stranger]);
  assert.equal((await sync(stranger)).ok,false);
  assert.equal(await visible(),0);
  assert.equal((await sync(singer.id,randomUUID())).ok,false);
  const initial = await sync(singer.id);
  assert.equal(initial.host_present,false);
  assert.equal(await visible(),1);
  const firstTab = randomUUID(), secondTab = randomUUID();
  assert.equal((await sync(owner.id, firstTab)).host_present,true);
  assert.equal((await sync(owner.id, firstTab)).revision,initial.revision);
  await sync(owner.id, secondTab);
  await c.query("update host_presence set last_seen_at=now()-interval '31 seconds' where client_instance_id=$1",[firstTab]);
  assert.equal((await sync(singer.id)).host_present,true);
  await c.query("update host_presence set revoked_at=now() where client_instance_id=$1",[secondTab]);
  assert.equal((await sync(owner.id,secondTab)).ok,false);
  assert.equal((await sync(singer.id)).host_present,false);
  assert.equal((await sync(owner.id,firstTab)).host_present,true);
  const { testDistribution } = await import("./scoring.mjs");
  await testDistribution(c);
  const { testPlayback } = await import("./playback.mjs");
  await testPlayback({ c, observer, room, owner, singer, sync, firstTab, connect, db, reserve: a });
  await c.query("update room_members set status='removed',left_at=now() where identity_id=$1",[singer.id]);
  assert.equal((await sync(singer.id)).ok,false);
  assert.equal(await visible(),0);
  assert.equal((await a()).error,"Denied");
  assert.equal((await c.query("select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='room_notices'")).rowCount,1);
  console.log("Queue, presence and notice RLS tests passed",db);
  const history = async actor => {
    await observer.query("select set_config('test.actor',$1,false)",[actor]);
    return (await observer.query("select public.get_session_history($1) as detail",[room])).rows[0].detail;
  };
  const list = async () => (await observer.query("select public.list_session_history() as rooms")).rows[0].rooms;
  assert.equal(await history(owner.id),null);
  assert.deepEqual(await list(),[]);
  await c.query("update rooms set status='closed', closed_at=now() where id=$1",[room]);
  assert.equal(await history(singer.id),null);
  assert.deepEqual(await list(),[]);
  assert.equal(await history(stranger),null);
  assert.deepEqual(await list(),[]);
  assert.equal((await c.query("select has_function_privilege('anon','public.get_session_history(uuid)','execute') as allowed")).rows[0].allowed,false);
  const {songs} = await history(owner.id);
  assert.deepEqual((await list()).map(r=>r.id),[room]);
  assert.equal(songs.length,(await c.query("select id from reservations where room_id=$1",[room])).rowCount);
  assert.ok(songs.some(s=>s.status==='cancelled' && s.score===null));
  assert.ok(songs.some(s=>s.status==='completed' && s.score>=70));
  assert.ok(songs.some(s=>s.status==='completed' && s.score===null));
  assert.ok(songs.some(s=>s.title));
  await c.query("update media_catalog set fetched_at=now()-interval '32 days',refresh_due_at=now()-interval '8 days',expires_at=now()-interval '2 days'");
  assert.deepEqual((await history(owner.id)).songs,songs.map(s=>({...s,title:null,channel:null})));
  console.log("Session history tests passed");
}
test().catch(e=>{console.error(e.message,e.where,e.position);process.exitCode=1;})
  .finally(()=>Promise.all(connections.map(c=>c.end())));
