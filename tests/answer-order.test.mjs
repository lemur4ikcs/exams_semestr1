import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculusAnswerOrder } from '../src/lib/calculusAnswerOrder.ts';

const load = name => JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url), 'utf8'));
const questions = load('calculus-exam-questions');
const sources = new Map(load('calculus').tickets.map(t => [t.id, t.blocks]));

function sequence(q) {
  const blocks = sources.get(q.oldTickets[0]) ?? [];
  const { parts } = calculusAnswerOrder(q.id, blocks, q.supplements.length);
  return parts.flatMap(part => part.kind === 'source' ? part.blocks.map(b => blocks.indexOf(b))
    : [part.kind === 'definition' ? 'definition' : 'lecture' + part.index]);
}

test('definitions and examples appear with their topic', () => {
  assert.deepEqual(sequence(questions[0]), [
    0,1,2,3,4,5,6,7,8,9,10,'definition',11,12,'lecture0',13,14,15,16,17,18,
  ]);
  assert.deepEqual(sequence(questions[4]), [0,5,6,7,8,9,1,2,3,4,10,11,'lecture0']);
  assert.deepEqual(sequence(questions[11]), [0,1,'lecture0',2,3,4,5,'lecture1']);
  assert.deepEqual(sequence(questions[12]), [0,3,1,2,'lecture0',4,5]);
  assert.deepEqual(sequence(questions[63]), [0,1,2,'definition','lecture0',3,4,5]);
});

test('reading order preserves all source blocks, proof pairs and lecture excerpts', () => {
  for (const q of questions) {
    const order = sequence(q);
    const blocks = sources.get(q.oldTickets[0]) ?? [];
    assert.deepEqual(order.filter(Number.isInteger).sort((a,b) => a-b), blocks.map((_,i) => i));
    assert.deepEqual(order.filter(x => String(x).startsWith('lecture')), q.supplements.map((_,i) => 'lecture' + i));
    blocks.forEach((b,i) => {
      if (b.type === 'proof') assert.equal(order[order.indexOf(i)-1], i-1, 'Question ' + q.id);
    });
  }
});

test('theory precedes applications and special cases', () => {
  const physics = load('physics').tickets;
  const geometry = load('geometry').questions;
  function ordered(html, ...topics) {
    let last = -1;
    for (const topic of topics) {
      assert.ok(html.indexOf(topic) > last, topic);
      last = html.indexOf(topic);
    }
  }
  ordered(physics[9].bodyHtml, 'Сила тяжести и вес', 'Сухое и жидкое трение', 'Ключевые отличия');
  ordered(physics[30].bodyHtml, 'Абсолютно твёрдое тело', '5 видов движения', 'Вывод закона движения');
  ordered(physics[39].bodyHtml, 'Гироскопический эффект', 'Прецессия гироскопа');
  ordered(geometry[66].blocks[0].html, 'Транспонированная', 'Комплексно сопряжённая', 'Сопряжённая', 'Симметрическая', 'Кососимметрическая');
});
