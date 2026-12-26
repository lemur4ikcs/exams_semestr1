import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildGeometryFormulaCloze,
  extractGeometryProofs,
  extractPhysicsProofs,
} from '../src/lib/subjectTrainers.ts';

const physics = JSON.parse(
  readFileSync(new URL('../src/data/physics.json', import.meta.url), 'utf8'),
);
const geometry = JSON.parse(
  readFileSync(new URL('../src/data/geometry.json', import.meta.url), 'utf8'),
);

test('extractPhysicsProofs returns clean 2–8 step proofs across physics tickets', () => {
  const proofs = extractPhysicsProofs(physics.tickets);
  assert.ok(proofs.length >= 60, `Expected at least 60 physics proofs, got ${proofs.length}`);
  const ids = new Set();
  for (const item of proofs) {
    assert.ok(!ids.has(item.id), `Duplicate proof id: ${item.id}`);
    ids.add(item.id);
    assert.ok(item.ticketId >= 1 && item.ticketId <= 58, `Invalid physics ticketId: ${item.ticketId}`);
    assert.ok(item.steps.length >= 2 && item.steps.length <= 8, `Step count out of range for ${item.id}: ${item.steps.length}`);
    for (const step of item.steps) {
      assert.ok(step.trim().length > 0, `Empty step in ${item.id}`);
    }
  }
});

test('extractGeometryProofs returns clean 2–8 step proofs without dangling colon-only headings', () => {
  const proofs = extractGeometryProofs(geometry.questions);
  assert.ok(proofs.length >= 25, `Expected at least 25 geometry proofs, got ${proofs.length}`);
  const ids = new Set();
  for (const item of proofs) {
    assert.ok(!ids.has(item.id), `Duplicate proof id: ${item.id}`);
    ids.add(item.id);
    assert.ok(item.ticketId >= 1 && item.ticketId <= 74, `Invalid geometry ticketId: ${item.ticketId}`);
    assert.ok(item.steps.length >= 2 && item.steps.length <= 8, `Step count out of range for ${item.id}: ${item.steps.length}`);
    for (const step of item.steps) {
      const plain = step.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      assert.ok(plain.length > 0, `Empty step in ${item.id}`);
      assert.ok(
        !(plain.endsWith(':') && plain.length < 70),
        `Dangling heading step in ${item.id}: ${plain}`,
      );
    }
  }
});

test('buildGeometryFormulaCloze masks substantive formulas and preserves math delimiters', () => {
  let covered = 0;
  for (const card of geometry.flashcards) {
    const cloze = buildGeometryFormulaCloze(card.back);
    if (cloze.blankCount > 0) {
      covered++;
      assert.ok(cloze.blankCount <= 3, `Too many blanks in card ${card.id}: ${cloze.blankCount}`);
      const blanks = cloze.segments.filter((s) => s.type === 'blank');
      assert.equal(blanks.length, cloze.blankCount);
      for (const b of blanks) {
        const isDisplay = b.content.startsWith('$$') && b.content.endsWith('$$');
        const isInline = b.content.startsWith('$') && b.content.endsWith('$') && !isDisplay;
        assert.ok(isDisplay || isInline, `Broken delimiter in blank for card ${card.id}: ${b.content}`);
      }
      const reconstructed = cloze.segments.map((s) => s.content).join('');
      assert.equal(reconstructed, card.back, `Reconstructed HTML mismatch for card ${card.id}`);
    }
  }
  assert.ok(
    covered >= 60,
    `Expected at least 60/66 geometry flashcards to have cloze blanks, got ${covered}/${geometry.flashcards.length}`,
  );
});
