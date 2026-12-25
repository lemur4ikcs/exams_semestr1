import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OFFICIAL_RATINGS_KEY,
  decodeOfficialRatings,
  readOfficialRatings,
  writeOfficialRatings,
  pickOfficialRecall,
} from '../src/lib/calculusOfficialProgress.ts';

test('official ratings accept exactly IDs 1–95 and known values', () => {
  assert.deepEqual(decodeOfficialRatings('{"0":"known","1":"known","01":"known","18":"repeat","76":"wrong","95":"known","96":"repeat","__proto__":"known"}'), {
    1: 'known', 18: 'repeat', 95: 'known',
  });
  for (const bad of [null, '[]', '{}', 'false', 'null', '[', '"test"']) {
    assert.deepEqual(decodeOfficialRatings(bad), {});
  }
});

test('read and write use only the isolated official key; unavailable storage is nonfatal', t => {
  const values = new Map([['matan_mifi_v1', 'legacy sentinel']]);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const write = t.mock.method(storage, 'setItem');
  assert.equal(writeOfficialRatings({17:'repeat',18:'known',95:'known'}), true);
  assert.deepEqual(readOfficialRatings(), {17:'repeat',18:'known',95:'known'});
  assert.equal(write.mock.calls[0].arguments[0], OFFICIAL_RATINGS_KEY);
  assert.equal(values.get('matan_mifi_v1'), 'legacy sentinel');
  write.mock.mockImplementation(() => { throw new Error('storage is disabled'); });
  assert.equal(writeOfficialRatings({17:'known'}), false);
});

test('recall prioritizes repeats, then unseen, and never picks the excluded or outside question', () => {
  const ratings = {17:'repeat', 18:'known', 95:'repeat'};
  assert.equal(pickOfficialRecall([17,18,19], ratings, undefined, () => .9),17);
  assert.equal(pickOfficialRecall([17,18,19], ratings, 17, () => .9),19);
  assert.equal(pickOfficialRecall([17,18], ratings, 17, () => .9),18);
  assert.equal(pickOfficialRecall([17], ratings, 17, () => .9),undefined);
  assert.equal(pickOfficialRecall([], ratings, undefined, () => .9),undefined);
});
