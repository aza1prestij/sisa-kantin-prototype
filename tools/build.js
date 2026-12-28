// Build the Sisa Kantin prototype as a static site from the canvas screens.
// Usage: node tools/build.js && python3 tools/dedupe.py   (writes ./site)
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const DCLite = require('./dc-lite.js');

const SRC = path.join(__dirname, '..', 'canvas');
const OUT = path.join(__dirname, '..', 'site');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const canvas = JSON.parse(fs.readFileSync(path.join(SRC, 'canvas.json'), 'utf8'));
const slugOf = (file) => (file === 'Main.dc.html' ? 'm01-sign-in' : file.replace(/\.dc\.html$/, ''));

const META = {
  'Main.dc.html': ['Canteen operator, Eco Warrior, teacher', 'PIN sign-in by school and role. Works offline.'],
  'm02-today.dc.html': ['Canteen operator', 'Headcount, meals cooked and served, and the day\'s weighing checklist.'],
  'm03-weigh.dc.html': ['Canteen operator', 'Pick the stage and edible/inedible, read the scale, tag the dish.'],
  'm04-plate-station.dc.html': ['Eco Warriors', 'Big-button mode at the tray return: tray count and two bins.'],
  'm05-menu.dc.html': ['Canteen operator', 'Today\'s dishes, portion sizes by school level, and least-eaten alerts.'],
  'm06-review.dc.html': ['Canteen operator', 'Day totals by stage, gaps to fix, and offline sync status.'],
  'w07-school-overview.dc.html': ['School head / teacher', 'Waste per meal against baseline and progress to the 15/20/25% gates.'],
  'w08-dishes.dc.html': ['School head / canteen', 'Least-eaten dishes, cook-to-headcount guidance and eating time.'],
  'w09-completeness.dc.html': ['Coordinating teacher', 'Which weighings are missing or flagged, and gate eligibility.'],
  'w10-district.dc.html': ['PPD / JPN', 'Cohort median, spread of school results and the school league table.'],
  'w11-gates.dc.html': ['KPM', 'The four gate checks for a phase and the funding-release decision.'],
  'w12-sdg-export.dc.html': ['KPM', 'Food-service figures for SDG 12.3.1(b), with the reporting route.']
};

const order = canvas.order;
const pages = order.map((file, i) => {
  const b = canvas.boards[file];
  return { file, slug: slugOf(file), title: b.title, mobile: b.w < 600, w: b.w, h: b.h, idx: i, meta: META[file] };
});

function between(s, a, b) {
  const i = s.indexOf(a);
  if (i < 0) return '';
  const j = s.indexOf(b, i + a.length);
  return s.slice(i + a.length, j);
}

function convert(p) {
  let src = fs.readFileSync(path.join(SRC, p.file), 'utf8');
  // links between screens -> clean URLs
  src = src.replace(/href="([\w-]+)\.dc\.html"/g, (m, name) => `href="/${slugOf(name + '.dc.html')}"`);
  const lang = (/<html lang="([^"]+)"/.exec(src) || [])[1] || 'en';
  const docTitle = between(src, '<title>', '</title>');
  const xdc = between(src, '<x-dc>', '</x-dc>');
  const helmet = between(xdc, '<helmet>', '</helmet>');
  const tpl = xdc.replace(/<helmet>[\s\S]*?<\/helmet>/, '').trim();
  const logic = between(src, 'data-dc-script', '</script>').replace(/^[^>]*>/, '').trim();

  // pre-render on the server with the same runtime the browser uses
  const sandbox = { DCLogic: DCLite.DCLogic, Math, Object, String, Number, Array };
  vm.createContext(sandbox);
  vm.runInContext(logic + '\nthis.Component = Component;', sandbox);
  const inst = new sandbox.Component({});
  const pre = DCLite.render(tpl, inst.renderVals(), []);

  const interactive = /\son[A-Z]\w*="\{\{/.test(tpl);
  const runtime = `<script type="text/x-dc-template" id="dc-tpl">${tpl}</script>
<script src="/dc-lite.js"></script>
<script>
var DCLogic = DCLite.DCLogic;
${logic}
DCLite.mount(document.getElementById('dc-root'), document.getElementById('dc-tpl').textContent, Component);
</script>`;
  const prev = pages[p.idx - 1], next = pages[p.idx + 1];
  const navLink = (q, label) => q ? `<a href="/${q.slug}" class="pt-btn">${label}</a>` : `<span class="pt-btn pt-off">${label}</span>`;
  const bar = `<header class="pt-bar" aria-label="Prototype navigation">
  <a href="/" class="pt-home">Sisa Kantin <span>prototype</span></a>
  <span class="pt-title">${p.title}</span>
  <nav class="pt-nav">${navLink(prev, '← Prev')}${navLink(next, 'Next →')}</nav>
</header>`;

  const body = p.mobile
    ? `${bar}\n<main class="pt-stage"><div class="pt-phone"><div id="dc-root">${pre}</div></div></main>`
    : `${bar}\n<div id="dc-root">${pre}</div>`;

  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${docTitle}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${helmet.trim()}
<link rel="stylesheet" href="/prototype.css">
<script>if (/[?&]thumb=1/.test(location.search)) document.documentElement.classList.add('pt-thumb');</script>
</head>
<body class="${p.mobile ? 'pt-mobile' : 'pt-web'}">
${body}
${interactive ? runtime : ''}
</body>
</html>
`;
  fs.writeFileSync(path.join(OUT, p.slug + '.html'), html.replace(/\n[ \t]+/g, '\n'));
  if (interactive) console.log('interactive:', p.slug);
}

pages.forEach(convert);

// index page
const card = (p) => `
      <a class="ix-card${p.mobile ? '' : ' ix-wide'}" href="/${p.slug}">
        <div class="ix-thumb" aria-hidden="true"><iframe src="/${p.slug}?thumb=1" loading="lazy" tabindex="-1" title="" style="width:${p.mobile ? 390 : 1280}px;height:${p.mobile ? 844 : 900}px"></iframe></div>
        <div class="ix-text">
          <span class="ix-num">${p.title.split(' · ')[0]}</span>
          <h3>${p.title.split(' · ').slice(1).join(' · ')}</h3>
          <p class="ix-role">${p.meta[0]}</p>
          <p>${p.meta[1]}</p>
        </div>
      </a>`;
const mobile = pages.filter((p) => p.mobile), web = pages.filter((p) => !p.mobile);
const index = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sisa Kantin — clickable prototype</title>
<meta name="description" content="Clickable prototype of the Sisa Kantin school canteen food-waste weighing platform: 6 mobile capture screens and 6 web dashboards.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/prototype.css">
</head>
<body class="ix">
<header class="ix-hero">
  <div class="ix-wrap">
    <p class="ix-kicker">Prototype · Sample data</p>
    <h1>Sisa Kantin</h1>
    <p class="ix-lede">The weighing platform behind the Sustainability Ecosystem Framework for food waste in Malaysian public school canteens. Canteen teams and Eco Warriors weigh waste on a phone; schools, districts and KPM see progress against the 15% gate, 20% target and 25% stretch, and the data feeds SDG Indicator 12.3.1(b).</p>
    <div class="ix-ctas">
      <a class="ix-cta" href="/${pages[0].slug}">Start with the mobile app</a>
      <a class="ix-cta ix-cta2" href="/${web[0].slug}">Open the dashboards</a>
    </div>
  </div>
</header>
<main class="ix-wrap">
  <section>
    <h2>Mobile capture app <span>canteen operators &amp; Eco Warriors · Bahasa Malaysia first</span></h2>
    <div class="ix-grid">${mobile.map(card).join('')}
    </div>
  </section>
  <section>
    <h2>Web dashboards <span>school · district · national</span></h2>
    <div class="ix-grid ix-grid-wide">${web.map(card).join('')}
    </div>
  </section>
  <footer class="ix-foot">
    <p><b>About this prototype.</b> All schools, figures and dates are illustrative sample data, kept consistent with the framework's working figures (17.4% of food input wasted, RM3,720 per school per year, about half of it in the kitchen). No real school or student data is shown. Phase names follow the draft six-phase plan (January 2027 – June 2031), which is still being finalised.</p>
  </footer>
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, 'index.html'), index);

fs.copyFileSync(path.join(__dirname, 'dc-lite.js'), path.join(OUT, 'dc-lite.js'));
fs.copyFileSync(path.join(__dirname, 'prototype.css'), path.join(OUT, 'prototype.css'));
console.log('built', fs.readdirSync(OUT).length, 'files');
