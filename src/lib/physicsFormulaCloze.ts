interface FormulaSegment {
  type: 'html' | 'blank';
  content: string;
  blankIdx?: number;
}

/** Splits Physics ticket answer HTML into prose + up to 3 interactive masked formula blanks. */
export function buildPhysicsFormulaCloze(answerHtml: string): {
  segments: FormulaSegment[];
  blankCount: number;
} {
  const segments: FormulaSegment[] = [];
  // Consume *every* delimiter pair, including $N$. Skipping its opening
  // dollar would pair the closing dollar with the start of the next formula.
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
        inner.includes('\\int') ||
        inner.includes('\\sum') ||
        inner.includes('\\Delta') ||
        inner.length >= 14);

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
