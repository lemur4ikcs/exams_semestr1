import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { officialCalculusUrl, parseOfficialCalculus } from '../src/lib/calculusOfficialRoute.ts';

const questions = JSON.parse(readFileSync(new URL('../src/data/calculus-exam-questions.json', import.meta.url), 'utf8'));
const parse = (path, params = '') => parseOfficialCalculus(path.split('/'), params, questions);

test('all 95 canonical theory and practice links open their own question, including #76 and #95', () => {
  for (let id = 1; id <= 95; id++) {
    for (const recall of [false, true]) {
      const [path, query] = officialCalculusUrl(id, recall).slice(2).split('?');
      assert.deepEqual(parse(path, query), { questionId: id, legacySource: undefined, recall });
    }
  }
});

test('legacy links never relabel numbers as official ones and ambiguity stays explicit', () => {
  assert.equal(parse('calculus/42').questionId, 61);
  assert.equal(parse('calculus/76').questionId, 95);
  assert.deepEqual(parse('calculus/18'), {questionId: undefined, legacySource: 18, recall: false});
  assert.deepEqual(questions.filter(q => q.oldTickets[0] === 18).map(q => q.id), [17, 18, 22]);
  assert.equal(officialCalculusUrl(undefined, false, 18), '#/calculus/exam?source=18');
  assert.equal(parse('calculus/18', 'mode=trainers').recall, true);
  assert.equal(parse('calculus/999').questionId, undefined);
  assert.equal(parse('calculus/exam/bad').questionId, -1);
  assert.equal(parse('calculus/exam', 'source=999').legacySource, undefined);
  assert.equal(parse('calculus/exam', 'from=76').questionId, undefined);
});

test('every one of the former 76 bookmarks leads to official content or an official choice', () => {
  let direct = 0, choice = 0;
  for (let id = 1; id <= 76; id++) {
    const route = parse('calculus/' + id);
    if (route.questionId) direct++;
    else if (route.legacySource) choice++;
  }
  assert.equal(direct, 66);
  assert.equal(choice, 10);
});

test('shared tabs preserve the official question without changing its ID', () => {
  const tabs = [
    [false, false, false, '#/calculus/exam/95', false, undefined, undefined],
    [true, false, false, '#/calculus/exam/95?recall=1', true, undefined, undefined],
    [false, false, true, '#/calculus/exam/95?view=cheat', false, undefined, true],
    [false, true, false, '#/calculus/exam/95?view=notes', false, true, undefined],
  ];
  for (const [practice, notes, cheat, expected, recall, expectedNotes, expectedCheat] of tabs) {
    const url = officialCalculusUrl(95, practice, undefined, notes, cheat);
    assert.equal(url, expected);
    const [path, query] = url.slice(2).split('?');
    const result = parse(path, query);
    assert.equal(result.questionId, 95);
    assert.equal(result.recall, recall);
    assert.equal(result.notes, expectedNotes);
    assert.equal(result.cheat, expectedCheat);
  }
});
