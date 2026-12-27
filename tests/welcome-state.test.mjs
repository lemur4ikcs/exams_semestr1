import assert from 'node:assert/strict';
import test from 'node:test';
import { shouldShowWelcome, welcomeSeenKey } from '../src/lib/welcomeState.ts';

test('welcomeSeenKey separates dev and main deployment lanes', () => {
  assert.equal(welcomeSeenKey('/exams_semestr1/'), 'exams_semestr1.main.welcome.seen.v1');
  assert.equal(welcomeSeenKey('/'), 'exams_semestr1.main.welcome.seen.v1');
  assert.equal(welcomeSeenKey('/exams_semestr1/dev/'), 'exams_semestr1.dev.welcome.seen.v1');
  assert.equal(welcomeSeenKey('/dev/index.html'), 'exams_semestr1.dev.welcome.seen.v1');
});

test('shouldShowWelcome waits for auth resolution and only shows for unseen guests', () => {
  assert.equal(
    shouldShowWelcome({ seen: false, authResolved: false, accountEmail: null }),
    false,
  );
  assert.equal(
    shouldShowWelcome({ seen: false, authResolved: true, accountEmail: null }),
    true,
  );
  assert.equal(
    shouldShowWelcome({ seen: true, authResolved: true, accountEmail: null }),
    false,
  );
  assert.equal(
    shouldShowWelcome({ seen: false, authResolved: true, accountEmail: 'student@example.com' }),
    false,
  );
});
