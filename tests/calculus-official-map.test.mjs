import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  formatOfficialBadge,
  mapCalculusToOfficial,
  matchOfficialScope,
  parseClozeTemplate,
  stripLegacyTicketPrefix,
} from '../src/lib/calculusOfficialMap.ts';

const officialQuestions = JSON.parse(
  readFileSync(new URL('../src/data/calculus-exam-questions.json', import.meta.url), 'utf8'),
);
const calculusData = JSON.parse(
  readFileSync(new URL('../src/data/calculus.json', import.meta.url), 'utf8'),
);

test('all 309 cards, 103 cloze items, and 112 proofs map cleanly to official questions 1–95', () => {
  const mapped = mapCalculusToOfficial(officialQuestions, calculusData);
  assert.equal(mapped.cards.length, 309);
  assert.equal(mapped.cloze.length, 103);
  assert.equal(mapped.proofs.length, 112);

  for (const list of [mapped.cards, mapped.cloze, mapped.proofs]) {
    for (const item of list) {
      assert.ok(item.officialId >= 1 && item.officialId <= 95, `invalid officialId for ${item.id}`);
      assert.ok(item.officialIds.length >= 1);
      assert.ok(item.displayLabel.includes(`№${item.officialId}`));
      assert.ok(!/^Билет\s*№?\s*\d+/i.test(item.displayLabel));
    }
  }
});

test('stripLegacyTicketPrefix and formatOfficialBadge handle single and split questions', () => {
  assert.equal(stripLegacyTicketPrefix('Билет №12 · Теорема'), 'Теорема');
  assert.equal(stripLegacyTicketPrefix('Билет 1 · Счётность'), 'Счётность');
  assert.equal(stripLegacyTicketPrefix('Определение'), 'Определение');
  assert.equal(formatOfficialBadge([61]), 'Вопрос №61');
  assert.equal(formatOfficialBadge([17, 18, 22]), 'Вопросы №17, №18, №22');
});

test('parseClozeTemplate extracts blanks accurately', () => {
  const parts = parseClozeTemplate('Пусть $A = [[B \\cup C]]$ и $x \\in [[D]]$.');
  assert.equal(parts.length, 5);
  assert.deepEqual(parts[1], { type: 'blank', content: 'B \\cup C', blankIndex: 0 });
  assert.deepEqual(parts[3], { type: 'blank', content: 'D', blankIndex: 1 });
});

test('matchOfficialScope filters by range and unlearned/repeat status', () => {
  const ratings = { 17: 'known', 18: 'repeat', 61: 'known' };
  assert.equal(matchOfficialScope([17, 18], 'all', ratings), true);
  assert.equal(matchOfficialScope([17, 18], 'repeat', ratings), true);
  assert.equal(matchOfficialScope([61], 'repeat', ratings), false);
  assert.equal(matchOfficialScope([17], '1-25', ratings), true);
  assert.equal(matchOfficialScope([61], '1-25', ratings), false);
  assert.equal(matchOfficialScope([61], '51-75', ratings), true);
  assert.equal(matchOfficialScope([95], '76-95', ratings), true);
});
