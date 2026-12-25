import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const outDir = path.join(root, 'src', 'data');
fs.mkdirSync(outDir, { recursive: true });

// 1. Extract Physics
{
  const html = fs.readFileSync(path.join(root, 'subjects', 'physics.html'), 'utf8');
  const metaMatch = html.match(/<script[^>]*id="tickets-meta"[^>]*>([\s\S]*?)<\/script>/);
  if (!metaMatch) throw new Error('Physics tickets-meta not found');
  const meta = JSON.parse(metaMatch[1]);

  const sections = [
    { id: 'kinematics', title: 'I. Кинематика (1–5)' },
    { id: 'dynamics', title: 'II. Динамика и НИСО (6–11)' },
    { id: 'energy', title: 'III. Энергия, импульс, момент импульса (12–30)' },
    { id: 'rigid', title: 'IV. Абсолютно твёрдое тело (31–40)' },
    { id: 'sto', title: 'V. Специальная теория относительности (41–55)' },
    { id: 'hydro', title: 'VI. Гидродинамика (56–58)' },
  ];

  const templates = new Map();
  const tplRe = /<template id="([^"]+)">([\s\S]*?)<\/template>/g;
  let m;
  while ((m = tplRe.exec(html)) !== null) {
    templates.set(m[1], m[2].trim());
  }

  const tickets = meta.map((t) => {
    const bodyHtml = templates.get(`tpl-ticket-${t.id}`) ?? '';
    const cardQuestionHtml = templates.get(`tpl-card-q-${t.id}`) ?? '';
    const cardAnswerHtml = templates.get(`tpl-card-a-${t.id}`) ?? '';
    const logHtml = templates.get(`tpl-log-${t.id}`) ?? '';
    if (!bodyHtml) throw new Error(`Missing tpl-ticket-${t.id}`);
    return {
      id: t.id,
      section: t.section,
      title: t.title,
      pages: t.pages,
      status: t.status,
      search: t.search,
      bodyHtml,
      cardQuestionHtml,
      cardAnswerHtml,
      logHtml,
    };
  });

  const svgCount = tickets.reduce((acc, t) => acc + (t.bodyHtml.match(/<svg/g)?.length ?? 0), 0);
  fs.writeFileSync(
    path.join(outDir, 'physics.json'),
    JSON.stringify({ sections, tickets }, null, 2),
    'utf8',
  );
  console.log(`Physics extracted: ${tickets.length} tickets, ${sections.length} sections, ${svgCount} SVGs`);
}

// 2. Extract Analytic Geometry
{
  const html = fs.readFileSync(path.join(root, 'subjects', 'analytic-geometry.html'), 'utf8');
  const start = html.indexOf('const DIAGRAMS =');
  const end = html.indexOf('const STORAGE_KEY =');
  if (start < 0 || end < 0) throw new Error('Geometry data bounds not found');

  const code = html.slice(start, end) + '\n;({ DIAGRAMS, QUESTIONS, FLASHCARDS, QUIZ });';
  const result = vm.runInNewContext(code, {});

  fs.writeFileSync(
    path.join(outDir, 'geometry.json'),
    JSON.stringify(
      {
        diagrams: result.DIAGRAMS,
        questions: result.QUESTIONS,
        flashcards: result.FLASHCARDS,
        quiz: result.QUIZ,
      },
      null,
      2,
    ),
    'utf8',
  );
  console.log(
    `Geometry extracted: ${result.QUESTIONS.length} questions, ${Object.keys(result.DIAGRAMS).length} diagrams, ${result.FLASHCARDS.length} flashcards, ${result.QUIZ.length} quiz items`,
  );
}

// 3. Extract Calculus
{
  const html = fs.readFileSync(path.join(root, 'subjects', 'calculus.html'), 'utf8');
  const start = html.indexOf('const pdfNote =');
  const end = html.indexOf("const STORAGE_KEY = 'matan_mifi_v1';");
  if (start < 0 || end < 0) throw new Error('Calculus data bounds not found');

  const code =
    html.slice(start, end) +
    '\n;({ TICKETS, CARD_ITEMS, CLOZE_ITEMS, PROOF_ITEMS });';
  const result = vm.runInNewContext(code, {
    document: { addEventListener() {} },
    window: {},
  });

  fs.writeFileSync(
    path.join(outDir, 'calculus.json'),
    JSON.stringify(
      {
        tickets: result.TICKETS,
        cardItems: result.CARD_ITEMS,
        clozeItems: result.CLOZE_ITEMS,
        proofItems: result.PROOF_ITEMS,
      },
      null,
      2,
    ),
    'utf8',
  );
  console.log(
    `Calculus extracted: ${result.TICKETS.length} tickets, ${result.CARD_ITEMS.length} cards, ${result.CLOZE_ITEMS.length} cloze, ${result.PROOF_ITEMS.length} proofs`,
  );
}
