import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export async function testPlayback({ c, observer, room, owner, singer, sync, firstTab, connect, db }) {
  await c.query("update reservations set status='cancelled',terminal_at=now() where status='committed'");
  await c.query("insert into playback_state(room_id) values($1)",[room]);
  const tv = await connect(db);
  for (const role of ["anon", "authenticated"]) {
    await tv.query("set role " + role);
    await assert.rejects(tv.query("select public.display_playback($1,'POLL','{}',null)",[room]),{code:"42501"});
    await assert.rejects(tv.query("select public.tv_display('ABC234','POLL','{}',null)"),{code:"42501"});
    await assert.rejects(tv.query("select public.reconcile_playback($1)",[room]),{code:"42501"});
  }
  await tv.query("set role service_role");
  await tv.query("select set_config('test.actor',$1,false)",[randomUUID()]);
  const human = async (action, data={}) => (await observer.query(
    "select public.playback_control($1,$2,$3) result",[room,action,data])).rows[0].result;
  let secret;
  const display = async (action, data={}, credential=secret) => (await tv.query(
    "select public.tv_display($1,$2,$3,$4) result",["ABC234",action,data,credential])).rows[0].result;
  const read = async () => (await human("READ")).context;
  const control = async (action, args={}) => human(action,{context:await read(),request:randomUUID(),...args});
  const poll = () => display("POLL",{heartbeat:true});
  const event = async (action,args={}) => display(action,{context:(await poll()).context,request:randomUUID(),...args});
  const due = async () => {
    await c.query("update playback_state set phase_deadline=now()-interval '1 second'");
    return poll();
  };
  await sync(singer.id);
  assert.ok((await human("ISSUE")).error);
  await sync(owner.id);
  assert.ok((await control("START")).error);
  const token = (await human("ISSUE")).token;
  secret = (await display("CLAIM",{},token)).credential;
  assert.ok(secret);
  assert.ok((await display("POLL",{},"0".repeat(64))).error);
  const idle = await poll();
  assert.equal(idle.room,"Test");
  assert.equal(idle.next.title,"Same title");
  assert.equal(idle.current,null);
  assert.ok((await display("CLAIM",{},token)).error);
  assert.ok((await event("READY")).ok);
  assert.ok((await control("START")).ok);
  assert.equal((await poll()).context.phase,"COUNTDOWN");
  assert.ok((await poll()).current.name);
  assert.equal((await due()).type,"LOAD");
  assert.ok((await event("ENDED")).error);
  assert.ok((await event("PLAYING")).ok);
  const native = { context: await read(), request: randomUUID() };
  assert.ok((await display("PAUSED",native)).ok);
  assert.ok((await display("PAUSED",native)).ok);
  assert.equal((await read()).phase,"PAUSED");
  assert.ok((await event("PLAYING")).ok);
  assert.ok((await control("PAUSE")).ok);
  assert.ok((await display("PAUSED",{...native,request:randomUUID()})).error);
  assert.equal((await read()).phase,"PLAYING");
  assert.ok((await event("PAUSED")).ok);
  assert.ok((await control("RESUME")).ok);
  assert.ok((await event("PLAYING")).ok);
  await c.query("update rooms set celebration_sound_enabled=false");
  const end = {context:await read(),request:randomUUID()};
  const [ended,duplicate] = await Promise.all([display("ENDED",end),display("ENDED",end)]);
  assert.ok(ended.ok);
  assert.deepEqual(ended,duplicate);
  assert.equal((await read()).phase,"SCORING");
  const reveal = await poll();
  assert.ok(reveal.current.score >= 70 && reveal.current.score <= 100);
  assert.equal(reveal.soundEnabled,true);
  const replay = await poll();
  assert.equal(replay.current.score,reveal.current.score);
  assert.equal(replay.deadline,reveal.deadline);
  assert.ok(Date.parse(reveal.deadline)-Date.parse(reveal.serverTime) <= 5000);
  await assert.rejects(c.query("update scores set score=75"),{code:"23514"});
  await assert.rejects(c.query("delete from scores"),{code:"23514"});
  const mine = async () => (await observer.query("select public.my_room_scores($1) as items",[room])).rows[0].items;
  const actor = (await c.query("select m.identity_id from room_members m join reservations r on m.id=r.singer_member_id join scores s on r.id=s.reservation_id")).rows[0];
  await sync(actor.identity_id);
  assert.equal((await mine())[0].score,reveal.current.score);
  await sync(actor.identity_id === owner.id ? singer.id : owner.id);
  assert.deepEqual(await mine(),[]);
  await sync(owner.id);
  assert.ok((await human("SKIP",{...end,request:randomUUID()})).error);
  assert.equal((await c.query("select * from scores")).rowCount,1);
  assert.equal((await due()).context.phase,"COUNTDOWN");
  assert.ok((await control("STOP")).ok);
  assert.equal((await poll()).type,"CLEAR");
  assert.ok((await event("CLEARED")).ok);
  assert.equal((await read()).phase,"IDLE");
  await control("START");
  await due();
  for (let i=0;i<3;i++) {
    assert.ok((await event("ERROR",{reason:"EMBED_DENIED"})).ok);
    if (i<2) assert.ok((await control("RETRY")).ok);
  }
  assert.ok((await control("RETRY")).error);
  await c.query("update host_presence set last_seen_at=now()-interval '31 seconds'");
  assert.equal((await poll()).context.phase,"ERROR");
  await sync(owner.id, firstTab);
  assert.equal((await c.query("select error_deadline from playback_state")).rows[0].error_deadline,null);
  await c.query("update host_presence set last_seen_at=now()-interval '61 seconds'");
  await c.query("update playback_state set updated_at=now()-interval '35 seconds'");
  assert.equal((await poll()).type,"CLEAR");
  await event("CLEARED");
  const other = await display("CLAIM",{},(await human("ISSUE")).token);
  assert.ok(other.pending);
  assert.ok((await display("POLL",{},other.credential)).pending);
  const claim = (await human("READ")).claims[0].id;
  assert.ok((await control("TRANSFER",{claim})).ok);
  assert.ok((await poll()).error);
  secret = other.credential;
  assert.ok((await event("READY")).ok);
  assert.equal((await read()).phase,"RECOVERY");
  assert.ok((await control("RESTART")).ok);
  await due();
  await event("ERROR",{reason:"NETWORK"});
  assert.equal((await read()).phase,"RECOVERY");
  await c.query("update display_sessions set lease_expires_at=now() where status='active'");
  assert.ok((await poll()).error);

  const reconcile = async () => tv.query("select public.reconcile_playback($1)",[room]);
  await reconcile();
  assert.equal((await read()).phase,"RECOVERY");
  const replacement = await display("CLAIM",{},(await human("ISSUE")).token);
  secret = replacement.credential;
  await event("READY");
  await control("RESTART");
  await due();
  await event("PLAYING");
  const raceContext = await read();
  const [skip, natural] = await Promise.all([
    human("SKIP",{context:raceContext,request:randomUUID()}),
    display("ENDED",{context:raceContext,request:randomUUID()}),
  ]);
  assert.equal(Number(!!skip.ok)+Number(!!natural.ok),1);
  assert.equal((await c.query("select * from scores")).rowCount,natural.ok ? 2 : 1);
  if (natural.ok) await due();
  else await event("CLEARED");
  assert.equal((await read()).phase,"COUNTDOWN");
  await due();
  await event("PLAYING");
  const active = (await c.query("select m.identity_id from playback_state s join reservations r on r.id=s.current_reservation_id join room_members m on m.id=r.singer_member_id")).rows[0];
  const otherIdentity = active.identity_id === singer.id ? owner.id : singer.id;
  await sync(otherIdentity);
  assert.ok((await control("STOP_MINE")).error);
  await sync(active.identity_id);
  assert.ok((await control("STOP_MINE")).ok);
  const oldClear = await read();
  await event("CLEARED");
  assert.ok((await display("CLEARED",{context:oldClear,request:randomUUID()})).error);
  await sync(owner.id,firstTab);
  for (let i=0;i<3;i++) {
    await due();
    await event("ERROR",{reason:"VIDEO_PRIVATE"});
    if (i<2) {
      assert.equal((await read()).phase,"ERROR");
      await control("SKIP");
      await event("CLEARED");
    }
  }
  assert.equal((await human("READ")).reason,"FAILURE_HOLD");
  assert.equal((await read()).phase,"RECOVERY");
  await control("RESTART");
  await due();
  await c.query("update playback_commands set deadline_at=now() where status='pending'");
  assert.equal((await poll()).context.phase,"RECOVERY");
  await control("STOP");
  await event("CLEARED");
  assert.equal((await read()).phase,"IDLE");
  await control("START");
  await due();
  await event("PLAYING");
  await event("ENDED");
  assert.equal((await poll()).soundEnabled,false);
  const before = (await c.query("select * from scores")).rowCount;
  await control("STOP");
  await event("CLEARED");
  assert.equal((await read()).phase,"IDLE");
  await c.query("update rooms set scoring_enabled=false");
  await c.query("update reservations set status='cancelled', position=null, terminal_at=now() where position>1");
  assert.ok((await control("START")).ok);
  await c.query("update rooms set scoring_enabled=true");
  await due();
  await event("PLAYING");
  assert.ok((await event("ENDED")).ok);
  assert.equal((await read()).phase,"IDLE");
  assert.equal((await c.query("select * from scores")).rowCount,before);
  assert.ok((await control("START")).error);
  console.log("Playback tests passed");
}
