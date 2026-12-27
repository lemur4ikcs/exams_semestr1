// Exercise the real migrations locally. No progress or user session goes to the live service.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import * as http from 'node:http';
import { loadEnv } from 'vite';
import { makeSyncDb } from '../tests/sync-db.mjs';
import { SUBJECTS, PHYSICS_DATA, GEOMETRY_DATA } from '../src/lib/datasets.ts';
import { extractPhysicsProofs, extractGeometryProofs } from '../src/lib/subjectTrainers.ts';
import { progressKeysFor, trainerKey, trainerResultsFrom } from '../src/lib/studyFields.ts';
import { sanitizeSchedulePlan, recordTicketLearnedToday, createEmptyDailyLog } from '../src/lib/studySchedule.ts';
import calculus from '../src/data/calculus.json' with { type: 'json' };

const uid = randomUUID(), other = randomUUID();
const stamp = (v, t = 100, c = 'phone') => ({v, t, c});
const db = await makeSyncDb();
const send = values => db.sync(uid, values);
try {
  const local = await db.fingerprint();
  assert.match(local, /^[0-9a-f]{32}$/, 'Missing function, wrong role permissions or disabled RLS');
  const keys = Object.values(progressKeysFor(calculus)).flat();
  const values = {
    'physics:ticket': 'learned', 'physics:formula': true, 'geometry:ticket': 'repeat',
    'calculus:ticket': true, 'calculus:official': 'known', 'calculus:proof': true,
    'calculus:card': 'repeat', 'calculus:cloze': 'done',
  };
  const batch = {};
  for (const k of keys) {
    const kind = k.split(':', 2).join(':');
    assert.ok(Object.hasOwn(values, kind), 'Add a contract example for '+kind);
    batch[k] = stamp(values[kind]);
  }
  for (const [subject, proofs] of [
    ['physics', extractPhysicsProofs(PHYSICS_DATA.tickets)],
    ['analytic-geometry', extractGeometryProofs(GEOMETRY_DATA.questions)],
  ]) {
    for (const proof of proofs) batch[trainerKey(subject, 'proof', proof.id)] = stamp('done');
  }
  const plan = sanitizeSchedulePlan({enabled:true, subjects:{physics:{dailyGoal:6, examDate:'2030-07-12'}}});
  const day = createEmptyDailyLog('2030-05-01');
  const log = id => recordTicketLearnedToday(day, 'physics', id, day.date);
  Object.assign(batch, {
    'schedule:plan':stamp(plan), 'schedule:daily':stamp(log(3)),
    'pref:theme':stamp('dark'), 'pref:font-size':stamp(16.5),
    'active:calculus':stamp(calculus.tickets.length),
  });
  const entries = Object.entries(batch);
  for (let i=0; i<entries.length; i+=100) await send(Object.fromEntries(entries.slice(i,i+100)));
  assert.deepEqual(await send({}), batch);
  let t = 200;
  for (const {id, total, modes} of SUBJECTS) {
    const active = id === 'calculus' ? 'active:calculus-official' : 'active:'+id;
    for (const {value:mode} of modes) {
      const visit = {subject:id,ticketId:total,mode};
      const saved = await send({[active]:stamp(total,++t), 'visit:last':stamp(visit,t)});
      assert.deepEqual(saved['visit:last'].v, visit);
      assert.equal(saved[active].v, total);
    }
  }
  // Old offline log delivered after a newer device, and a repeated request.
  for (let i=0; i<2; i++) {
    const saved = await send({'schedule:daily':stamp(log(5), 80,'desktop')});
    assert.deepEqual(saved['schedule:daily'].v.done.physics,[3,5]);
    assert.ok(saved['schedule:daily'].t > 100);
  }
  const next = createEmptyDailyLog('2030-05-02');
  assert.deepEqual((await send({'schedule:daily':stamp(next,300)}))['schedule:daily'].v,next);
  const added = trainerKey('physics','future-mode','task-701');
  const future = await send({
    [added]:stamp('known'), 'calculus:official:501':stamp('repeat'),
    'physics:ticket:601':stamp('repeat'), 'geometry:ticket:702':stamp('learned'),
    'visit:last':stamp({subject:'calculus',ticketId:501,mode:'future-mode'},400),
  });
  assert.equal(trainerResultsFrom({[added]:future[added].v})[added],'known');
  const clear = {'calculus:official:1':stamp(null,500)};
  await send(clear);
  assert.deepEqual((await send({'calculus:official:1':stamp('known',1)}))['calculus:official:1'],clear['calculus:official:1']);
  assert.deepEqual(await db.sync(other,{}),{});
  await assert.rejects(db.sync(other,clear,uid),{code:'42501'});
  for (const [k,v] of Object.entries({
    'pref:theme':'arbitrary','pref:font-size':40,'schedule:plan':{...plan,enabled:'yes'},
    'schedule:daily':{...day,date:'2030-02-31'},'auth:token':'dummy','visit:last':{subject:'physics',ticketId:0,mode:'notes'},
  })) await assert.rejects(send({[k]:stamp(v,600)}),{code:'22023'});
  console.log('Sync SQL verified:', entries.length, 'fields,', SUBJECTS.flatMap(s=>s.modes).length, 'modes, offline merge and account isolation.');
  const env = loadEnv('production', process.cwd(), 'VITE_EXAM_SUPABASE_');
  const url = env.VITE_EXAM_SUPABASE_URL, key = env.VITE_EXAM_SUPABASE_PUBLISHABLE_KEY;
  if (process.argv.includes('--local')) {
    console.log('Local contract only. Live check skipped explicitly.');
  } else if (!url && !key) {
    console.warn('Guest-only build without a Supabase connection. Live check skipped.');
  } else {
    assert.match(url ?? '', /^https:\/\/[a-z0-9]{20}\.supabase\.co\/?$/);
    assert.match(key ?? '', /^sb_publishable_[A-Za-z0-9_-]+$/);
    http.setGlobalProxyFromEnv?.();
    const res = await fetch(new URL('/rest/v1/rpc/exam_sync_contract_v1',url), {
      headers:{apikey:key,'Cache-Control':'no-cache'},signal:AbortSignal.timeout(12000),redirect:'error',
    });
    assert.ok(res.ok, 'Cannot verify Supabase sync contract, HTTP '+res.status);
    assert.equal(await res.json(), local, 'Supabase sync function differs from the tested migrations. Check migrations before release.');
    console.log('Live Supabase sync contract matches the tested SQL.');
  }
} finally {
  await db.close();
}
