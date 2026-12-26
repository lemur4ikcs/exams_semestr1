import type { GeometryQuestion, PhysicsTicket } from '../types/study.ts';

export interface ProofBuilderItem {
  id: string;
  ticketId: number;
  badge: string;
  title: string;
  statementHtml?: string;
  steps: string[];
  section?: string;
}

export interface FormulaClozeSegment {
  type: 'html' | 'blank';
  content: string;
  blankIdx?: number;
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function findClosingDiv(html: string, contentStart: number): number {
  let depth = 1;
  const tagRe = /<\/?div\b[^>]*>/gi;
  tagRe.lastIndex = contentStart;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(html)) !== null) {
    if (m[0].startsWith('</')) depth--;
    else depth++;
    if (depth === 0) return m.index;
  }
  return html.length;
}

export function extractPhysicsProofs(tickets: readonly PhysicsTicket[]): ProofBuilderItem[] {
  const result: ProofBuilderItem[] = [];
  for (const t of tickets) {
    const parts = t.bodyHtml.split('<div class="proof-block">').slice(1);
    parts.forEach((part, idx) => {
      const head = part.match(/<span>([\s\S]*?)<\/span>/i)?.[1]?.trim() || '';
      const marker = '<div class="proof-body">';
      const bodyStart = part.indexOf(marker);
      if (bodyStart < 0) return;
      const contentStart = bodyStart + marker.length;
      const contentEnd = findClosingDiv(part, contentStart);
      const body = part.slice(contentStart, contentEnd).trim();

      const lis = [...body.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
        .map((x) => x[1].trim())
        .filter((s) => stripTags(s).length > 0);

      let steps: string[] = [];
      if (lis.length >= 2) {
        steps = lis;
      } else {
        const blockRe = /<(p|div\s+class="math-scroll")[^>]*>([\s\S]*?)<\/(?:p|div)>/gi;
        for (const bm of body.matchAll(blockRe)) {
          const isMath = bm[1].toLowerCase().startsWith('div');
          const chunk = bm[0].trim();
          if (isMath && steps.length > 0) {
            steps[steps.length - 1] += `\n${chunk}`;
          } else if (stripTags(chunk).length > 6) {
            steps.push(chunk);
          }
        }
      }

      if (steps.length >= 2 && steps.length <= 8) {
        result.push({
          id: `phys-proof-${t.id}-${idx}`,
          ticketId: t.id,
          badge: `Билет №${t.id}`,
          title: head || t.title,
          steps,
          section: t.section,
        });
      }
    });
  }
  return result;
}

export function extractGeometryProofs(questions: readonly GeometryQuestion[]): ProofBuilderItem[] {
  const result: ProofBuilderItem[] = [];
  for (const q of questions) {
    q.blocks.forEach((block, blockIdx) => {
      if (!block.proof) return;
      const rawChunks: { isMath: boolean; html: string }[] = [];
      const re = /<(p|li|div\s+class="math-scroll")[^>]*>([\s\S]*?)<\/(?:p|li|div)>/gi;
      let m: RegExpExecArray | null;
      while ((m = re.exec(block.proof)) !== null) {
        const isMath = m[1].toLowerCase().startsWith('div');
        const inner = m[2].trim();
        const plain = stripTags(inner);
        if (plain.length <= 2) continue;
        rawChunks.push({ isMath, html: isMath ? m[0].trim() : inner });
      }

      // Attach math-scroll blocks to preceding step and merge short heading-only lines into the next step.
      const merged: string[] = [];
      let pendingHeading = '';
      for (const chunk of rawChunks) {
        if (chunk.isMath && merged.length > 0) {
          merged[merged.length - 1] += `\n${chunk.html}`;
          continue;
        }
        const plain = stripTags(chunk.html);
        if (!chunk.isMath && plain.endsWith(':') && plain.length < 70) {
          pendingHeading = pendingHeading ? `${pendingHeading}<br>${chunk.html}` : chunk.html;
          continue;
        }
        const combined = pendingHeading ? `${pendingHeading}<br>${chunk.html}` : chunk.html;
        pendingHeading = '';
        merged.push(combined);
      }
      if (pendingHeading && merged.length > 0) {
        merged[merged.length - 1] += `<br>${pendingHeading}`;
      }

      if (merged.length >= 2 && merged.length <= 8) {
        result.push({
          id: `geo-proof-${q.id}-${blockIdx}`,
          ticketId: q.id,
          badge: `Вопрос №${q.id}`,
          title: block.label || q.title,
          statementHtml: block.html,
          steps: merged,
          section: q.section,
        });
      }
    });
  }
  return result;
}

/** Splits Analytic Geometry answer HTML into prose + up to 3 interactive masked formula blanks. */
export function buildGeometryFormulaCloze(answerHtml: string): {
  segments: FormulaClozeSegment[];
  blankCount: number;
} {
  const segments: FormulaClozeSegment[] = [];
  const mathRe = /(\$\$[\s\S]+?\$\$|\$[^$\n]+\$)/g;
  let last = 0;
  let blankIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = mathRe.exec(answerHtml)) !== null) {
    const raw = m[1];
    const isDisplay = raw.startsWith('$$');
    if (!isDisplay && (raw.length < 7 || raw.length > 182)) continue;
    const inner = isDisplay ? raw.slice(2, -2).trim() : raw.slice(1, -1).trim();
    const isSubstantive =
      blankIdx < 3 &&
      (isDisplay ||
        inner.includes('=') ||
        inner.includes('\\frac') ||
        inner.includes('\\iff') ||
        inner.includes('\\Rightarrow') ||
        inner.includes('\\parallel') ||
        inner.includes('\\perp') ||
        inner.includes('\\det') ||
        inner.includes('\\vec') ||
        inner.includes('\\cos') ||
        inner.includes('\\sin') ||
        inner.length >= 12);

    if (isSubstantive) {
      if (m.index > last) {
        segments.push({ type: 'html', content: answerHtml.slice(last, m.index) });
      }
      segments.push({ type: 'blank', content: raw, blankIdx: blankIdx++ });
      last = mathRe.lastIndex;
    }
  }

  if (last < answerHtml.length) {
    segments.push({ type: 'html', content: answerHtml.slice(last) });
  }

  return { segments, blankCount: blankIdx };
}
