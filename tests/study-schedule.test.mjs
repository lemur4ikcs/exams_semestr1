import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAutoDailyGoal,
  computeTodaySummary,
  daysUntilExam,
  recordTicketLearnedToday,
  sanitizeDailyLog,
  sanitizeSchedulePlan,
} from '../src/lib/studySchedule.ts';

test('daysUntilExam and computeAutoDailyGoal handle future, today, past, and zero remaining', () => {
  assert.equal(daysUntilExam('2026-12-30', '2026-12-26'), 4);
  assert.equal(daysUntilExam('2026-12-26', '2026-12-26'), 0);
  assert.equal(daysUntilExam('2026-12-25', '2026-12-26'), -1);
  assert.equal(daysUntilExam('invalid', '2026-12-26'), null);

  assert.equal(computeAutoDailyGoal(10, '2026-12-30', '2026-12-26'), 3);
  assert.equal(computeAutoDailyGoal(0, '2026-12-30', '2026-12-26'), 0);
  assert.equal(computeAutoDailyGoal(100, '2026-12-27', '2026-12-26'), 30);
});

test('sanitizeSchedulePlan and sanitizeDailyLog validate bounds and roll over dates', () => {
  const plan = sanitizeSchedulePlan({
    enabled: true,
    subjects: {
      physics: { examDate: '2027-01-10', dailyGoal: 42 },
      'analytic-geometry': { examDate: '2027-02-31', dailyGoal: -3 },
      calculus: { examDate: '2027-01-15', dailyGoal: 4.6 },
    },
  });
  assert.deepEqual(plan, {
    enabled: true,
    subjects: {
      physics: { examDate: '2027-01-10', dailyGoal: 30 },
      'analytic-geometry': { examDate: '', dailyGoal: 0 },
      calculus: { examDate: '2027-01-15', dailyGoal: 5 },
    },
  });

  // Stale date resets done lists
  assert.deepEqual(
    sanitizeDailyLog({ date: '2026-12-25', done: { physics: [1, 2] } }, '2026-12-26'),
    { date: '2026-12-26', done: { physics: [], 'analytic-geometry': [], calculus: [] } },
  );
});

test('recordTicketLearnedToday deduplicates and computeTodaySummary caps per subject goal', () => {
  const today = '2026-12-26';
  let log = sanitizeDailyLog(null, today);
  log = recordTicketLearnedToday(log, 'physics', 3, today);
  log = recordTicketLearnedToday(log, 'physics', 3, today);
  log = recordTicketLearnedToday(log, 'physics', 5, today);
  log = recordTicketLearnedToday(log, 'physics', 7, today);
  log = recordTicketLearnedToday(log, 'physics', 9, today);
  assert.deepEqual(log.done.physics, [3, 5, 7, 9]);

  const plan = sanitizeSchedulePlan({
    enabled: true,
    subjects: {
      physics: { examDate: '2027-01-05', dailyGoal: 3 },
      'analytic-geometry': { examDate: '2027-01-10', dailyGoal: 2 },
      calculus: { examDate: '', dailyGoal: 0 },
    },
  });

  const summary = computeTodaySummary(plan, log, undefined, today);
  assert.equal(summary.totalGoal, 5);
  assert.equal(summary.totalDone, 3);
  assert.equal(summary.remainingToday, 2);
  assert.equal(summary.completed, false);
  assert.equal(summary.bySubject.physics.done, 4);
  assert.equal(summary.bySubject.physics.daysLeft, 10);
});
