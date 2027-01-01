// The build substitutes its immutable asset names and the fingerprint of public assets.
// An unbuilt Vite development server should not cache source modules.
const RELEASE = "cb007fa105bf1f54-0d184e75c863c450";
const URLS = ["assets/CalculusExamReader-DiHKIXjz.js","assets/CalculusOfficialNotes-Cqyqh4CY.js","assets/CalculusOfficialSuite-Cs2m0k1Z.js","assets/CalculusOfficialTrainer-cHaQx9bQ.js","assets/ExpressCheatSheet-85O6LG-B.js","assets/GeometryGapsView-DEC3vqeB.js","assets/GeometryReader-CmVKSDOf.js","assets/GeometryTrainer-CBq2rs6A.js","assets/PhysicsCardsTrainer-eGqluszu.js","assets/PhysicsLogView-9UC4XCHD.js","assets/PhysicsReader-BAezP5SC.js","assets/StudyTicketParts-C-EML2tu.js","assets/Switch-C6iZyBeh.js","assets/TicketPager-ClD_e9VA.js","assets/WeakReviewSession-DqwmWZLm.js","assets/calculusData-M7tHBmPk.js","assets/calculusOfficialMap-CYjhGdTJ.js","assets/geometryProperties-1ZtiEz0u.js","assets/glass-accordion-xeTNMz40.js","assets/index-DwJ-pMYS.js","assets/index-PuWP_uM0.css","assets/proofBuilder-CMM3sksw.js","assets/runtime-C8ducbGb.js","assets/sheet-presentation-COcKyJLM.js","assets/subjectTrainers-C5S5QeuI.js","assets/tickets-calculus-CK_yj8kP.js","assets/tickets-geometry-2iU8PsPR.js","assets/tickets-physics-BgWfPoeY.js","assets/vendor-icons-4fXSTmup.js","assets/vendor-motion-L5Z1bdlz.js","assets/vendor-react-BgWCUZd2.js","assets/vendor-supabase-CeVKXX8I.js","manifest.webmanifest","icon.svg","katex/katex.min.css","katex/katex.min.js","katex/contrib/auto-render.min.js","katex/fonts/KaTeX_AMS-Regular.woff2","katex/fonts/KaTeX_Caligraphic-Bold.woff2","katex/fonts/KaTeX_Caligraphic-Regular.woff2","katex/fonts/KaTeX_Fraktur-Bold.woff2","katex/fonts/KaTeX_Fraktur-Regular.woff2","katex/fonts/KaTeX_Main-Bold.woff2","katex/fonts/KaTeX_Main-BoldItalic.woff2","katex/fonts/KaTeX_Main-Italic.woff2","katex/fonts/KaTeX_Main-Regular.woff2","katex/fonts/KaTeX_Math-BoldItalic.woff2","katex/fonts/KaTeX_Math-Italic.woff2","katex/fonts/KaTeX_SansSerif-Bold.woff2","katex/fonts/KaTeX_SansSerif-Italic.woff2","katex/fonts/KaTeX_SansSerif-Regular.woff2","katex/fonts/KaTeX_Script-Regular.woff2","katex/fonts/KaTeX_Size1-Regular.woff2","katex/fonts/KaTeX_Size2-Regular.woff2","katex/fonts/KaTeX_Size3-Regular.woff2","katex/fonts/KaTeX_Size4-Regular.woff2","katex/fonts/KaTeX_Typewriter-Regular.woff2"];
const scope = new URL(self.registration.scope);
const prefix = 'exam-prep-offline:' + scope.pathname + ':';
const cacheName = prefix + RELEASE;
const absolute = (path) => new URL(path, scope).href;
const legacy = 'exam-prep-v6-cache-1'; // Shared by older main/dev. Do not remove it.
const pack = new Set(URLS);
const owns = (url) => url.origin === scope.origin && url.pathname.startsWith(scope.pathname);
const hashed = (path) => /^assets\/[\w.-]+-[\w-]{8,}\.(js|css)$/.test(path);

async function prepare() {
  if (!RELEASE) return;
  const cache = await caches.open(cacheName);
  const oldNames = (await caches.keys()).filter((name) =>
    name !== cacheName && (name.startsWith(prefix) || name === legacy));
  const htmlPath = absolute('index.html');
  const html = await fetch(htmlPath, { cache: 'reload' });
  if (!html.ok) throw Error('Offline shell unavailable');
  const markup = await html.clone().text();
  const entry = URLS.find((path) => /^assets\/index-[\w-]+\.js$/.test(path));
  if (!entry || !markup.includes(entry)) throw Error('Offline shell release mismatch');
  // One background fetch at a time, after the load event. Reuse an identical hashed
  // bundle already held by a previous release rather than downloading it again.
  for (const path of URLS) {
    const url = absolute(path);
    if (await cache.match(url)) continue;
    let res;
    const sameVendor = prefix + RELEASE.split('-')[0] + '-';
    for (const name of oldNames) {
      if (!hashed(path) && !name.startsWith(sameVendor)) continue;
      res = await caches.match(url, { cacheName: name });
      if (res) break;
    }
    res ||= await fetch(url, { cache: hashed(path) ? 'force-cache' : 'no-cache' });
    if (!res.ok) throw Error('Offline asset unavailable');
    await cache.put(url, res);
  }
  await cache.put(htmlPath, html);
  await self.skipWaiting();
}

self.addEventListener('install', (event) => {
  event.waitUntil(prepare());
});

self.addEventListener('activate', (event) => {
  if (!RELEASE) return;
  event.waitUntil((async () => {
    // Retain one prior release for tabs still running that version, and never
    // touch cache data for the stable site, another project or another app.
    const old = (await caches.keys()).filter((name) => name.startsWith(prefix) && name !== cacheName);
    for (const name of old.slice(0, -1)) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!RELEASE || req.method !== 'GET' || req.headers.has('authorization')) return;
  const url = new URL(req.url);
  if (!owns(url)) return;
  const path = url.pathname.slice(scope.pathname.length);
  if (req.mode === 'navigate' && (path === '' || path === 'index.html')) {
    // Navigations always check for a release online. Offline, use the HTML from
    // the same completed installation as its JS/CSS, independent of query flags.
    event.respondWith(fetch(req).catch(async () =>
      (await caches.match(absolute('index.html'), { cacheName })) || Response.error()));
    return;
  }
  // Serve only the build's explicit static file list; do not cache APIs, private
  // requests, arbitrary paths or a different GitHub Pages project.
  if (url.search) return;
  if (pack.has(path)) {
    event.respondWith((async () => (await caches.match(req, { cacheName })) || fetch(req))());
  } else if (hashed(path)) {
    // An open tab may still lazy-load a chunk from the previous release. Consult
    // only this app's caches and only an exact public hashed URL; don't store misses.
    event.respondWith((async () => {
      for (const name of await caches.keys()) {
        if (name !== legacy && !name.startsWith(prefix)) continue;
        const hit = await caches.match(req, { cacheName: name });
        if (hit) return hit;
      }
      return fetch(req);
    })());
  }
});
