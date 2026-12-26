// The geometry notes use 1° … 10° for numbered properties. Keep this
// convention local to the reader; never rewrite arbitrary course TeX.
export function geometryProperties(html: string): string {
  if (!html.includes('^\\circ')) return html;

  // Matrix properties sometimes share a single <li>. Only split a row
  // that already starts with a numbered property.
  return html
    .replace(/<li>\$[1-9]\^\\circ\\ [\s\S]*?<\/li>/g,
      row => row.replace(/;\s+(?=\$[1-9]\^\\circ\\ )/g, ';</li><li>'))
    .replace(/<li>((?:<strong>|<em>)?)\$([1-9]|10)\^\\circ(\$:?|\\ )/g,
      (_, emphasis, number, end) =>
        `<li class="study-numbered"><span class="study-ordinal">${number}.</span>${emphasis}${end === '\\ ' ? '$' : ''}`)
    .replace(/<strong><\/strong>|<em><\/em>/g, '')
    .replace(/(<p>|<strong>|[.:;] )\$([1-9])\^\\circ\$:?((?:<\/strong>)?\s)(?!и )/g, '$1$2.$3')
    .replace(/\$((?:[1-9]|10)\^\\circ(?:,\s*[1-9]\^\\circ)+)\$/g,
      (_, refs: string) => refs.replaceAll('^\\circ', ''))
    .replace(/\$([1-9])\^\\circ\$–\$([1-9])\^\\circ\$/g, '$1–$2')
    // References in prose, not degree symbols in angle expressions.
    .replace(/((?<!\p{L})(?:свойств[оау]|по|силу|из|случай|для|откуда|и|Доказательство|перестановкой|<strong>|\(|\(Упр\)|<\/code>)\s*)\$([1-9]|10)\^\\circ\$/giu, '$1$2')
    .replace(/\$([1-9])\^\\circ\\ /g, '$1. $');
}
