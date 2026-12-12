import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { preparationRows, preparationFields } from '../global-trips/sync-core.mjs';
import { validateState } from '../services/trip-sync/src/worker.mjs';
import { emptyState, mergeStates } from '../global-trips/sync-core.mjs';
import { TripCloudSync } from '../global-trips/cloud-sync.mjs';
const trip=JSON.parse(fs.readFileSync('global-trips/trips/2026-maldives-bangkok/trip.json'));
test('personal essentials have separate keys while shared and historical keys stay intact',()=>{
 assert.deepEqual(preparationRows({key:'hat',owner:'JT+QX'}).map(x=>x.key),['hat:JT','hat:QX']);
 assert.equal(preparationRows({key:'sun1',owner:'JT+QX'})[0].key,'sun1');
 assert.equal(preparationRows({key:'future',owner:'JT+QX',preparationMode:'each'}).length,2);
 const state=emptyState();state.checks.hat=true;state.checks['hat:JT']=true;state.checks['hat:QX']=false;state.checks['review:hat:JT']=true;state.notes['owner:sun1']='QX';
 state.packingStates['hat:JT']='owned';state.notes['prep:hat:QX']='周五准备';
 assert.equal(validateState(state),true);
 state.checks['unrelated:JT']=true;assert.equal(validateState(state),false);
});
test('two people editing the same item merge without overwriting one another',()=>{
 const base=emptyState(),jt=emptyState(),qx=emptyState();jt.checks['hat:JT']=true;qx.checks['hat:QX']=true;
 const {merged,conflicts}=mergeStates(base,jt,qx);assert.equal(conflicts.length,0);
 assert.equal(merged.checks['hat:JT'],true);assert.equal(merged.checks['hat:QX'],true);
});
test('every generated field is accepted and bounded by the service allowlist',()=>{
 const state=emptyState();for(const [g,keys] of Object.entries(preparationFields(trip)))for(const key of keys)state[g][key]=g==='checks'?false:g==='packingStates'?'owned':'test';
 assert.equal(validateState(state),true);
});

function cloudFixture(t) {
  const events = [], states = [];
  const cloud = new TripCloudSync({
    apiBase: 'https://example.invalid', tripId: trip.id,
    onStatus: event => events.push(event), onChange: state => states.push(state), onEditable() {}
  });
  for (const name of ['localStorage', 'sessionStorage']) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    const data = new Map();
    const value = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  t.after(() => clearTimeout(cloud.timer));
  return { cloud, events, states, key: 'jt_' + 'x'.repeat(43) };
}

test('manual login keeps drafts hidden until verified, then merges and saves them', async t => {
  const { cloud, events, states, key } = cloudFixture(t);
  const draft = emptyState();
  draft.notes.food = 'local draft';
  localStorage.setItem(cloud.cacheKey, JSON.stringify({ base: emptyState(), current: draft, revision: 1 }));
  cloud.request = async () => { throw Object.assign(new Error(), { status: 401 }); };
  assert.equal(await cloud.login(key, false), false);
  assert.ok(states.every(s => !s.notes.food));
  assert.ok(events.every(e => !e.loggedIn));
  const remote = emptyState();
  remote.checks['hat:JT'] = true;
  let put;
  cloud.request = async (method, body) => {
    if (method === 'GET') return { state: remote, revision: 2 };
    put = body;
    return { state: body.state, revision: 3 };
  };
  await cloud.login(key, false);
  assert.equal(put.revision, 2);
  assert.equal(put.state.notes.food, 'local draft');
  assert.equal(put.state.checks['hat:JT'], true);
  assert.equal(events.at(-1).loggedIn, true);
});

test('expired login clears displayed values and keeps pending edits for reauthentication', async t => {
  const { cloud, events, states, key } = cloudFixture(t);
  const remote = emptyState();
  remote.budgets.flights = 1234;
  cloud.request = async () => ({ state: remote, revision: 1 });
  await cloud.login(key, true);
  assert.equal(states.at(-1).budgets.flights, 1234);
  cloud.edit('notes', 'food', 'pending');
  cloud.request = async () => { throw Object.assign(new Error(), { status: 401 }); };
  await cloud.sync();
  assert.deepEqual(states.at(-1), emptyState());
  assert.equal(events.at(-1).loggedIn, false);
  assert.equal(JSON.parse(localStorage.getItem(cloud.cacheKey)).current.notes.food, 'pending');
});

test('offline edits with unavailable browser storage never report a durable local save', async t => {
  const { cloud, events, key } = cloudFixture(t);
  cloud.request = async () => ({ state: emptyState(), revision: 1 });
  await cloud.login(key, true);
  localStorage.setItem = () => { throw new Error('quota'); };
  cloud.edit('notes', 'food', 'still in memory');
  cloud.request = async () => { throw new Error('offline'); };
  await cloud.sync();
  assert.equal(events.at(-1).kind, 'error');
  assert.match(events.at(-1).message, /保持页面打开/);
  assert.equal(cloud.current.notes.food, 'still in memory');
});
