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
  'Main.dc.html': ['Pengusaha kantin, Eco Warrior, guru', 'Log masuk dengan PIN mengikut sekolah dan peranan. Boleh digunakan tanpa talian.'],
  'm02-today.dc.html': ['Pengusaha kantin', 'Jangkaan bilangan murid, hidangan yang dimasak dan dihidangkan, serta senarai timbangan hari ini.'],
  'm03-weigh.dc.html': ['Pengusaha kantin', 'Pilih peringkat dan jenis sisa, baca penimbang dan tandakan menu.'],
  'm04-plate-station.dc.html': ['Eco Warriors', 'Mod butang besar di tempat pemulangan dulang: kiraan dulang dan dua tong.'],
  'm05-menu.dc.html': ['Pengusaha kantin', 'Menu hari ini, saiz hidangan mengikut tahap sekolah dan amaran menu yang paling banyak dibuang.'],
  'm06-review.dc.html': ['Pengusaha kantin', 'Jumlah harian mengikut peringkat, perkara yang perlu disemak dan status penyegerakan.'],
  'w07-school-overview.dc.html': ['Guru besar / guru', 'Sisa setiap hidangan berbanding garis dasar dan kemajuan ke arah ambang 15/20/25%.'],
  'w08-dishes.dc.html': ['Guru besar / pengusaha kantin', 'Menu paling banyak dibuang, panduan memasak mengikut bilangan murid dan masa makan.'],
  'w09-completeness.dc.html': ['Guru penyelaras', 'Timbangan yang tiada atau ditanda, dan kelayakan untuk ujian ambang.'],
  'w10-district.dc.html': ['PPD / JPN', 'Median kohort, taburan keputusan dan jadual kedudukan sekolah.'],
  'w11-gates.dc.html': ['KPM', 'Empat ujian ambang bagi setiap fasa dan keputusan pengeluaran peruntukan.'],
  'w12-sdg-export.dc.html': ['KPM', 'Angka sektor perkhidmatan makanan untuk SDG 12.3.1(b) beserta laluan pelaporan.']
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
  const bar = `<header class="pt-bar" aria-label="Navigasi prototaip">
  <a href="/" class="pt-home">Sisa Kantin <span>prototaip</span></a>
  <span class="pt-title">${p.title}</span>
  <nav class="pt-nav">${navLink(prev, '← Sebelum')}${navLink(next, 'Seterusnya →')}</nav>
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
<html lang="ms">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sisa Kantin — prototaip interaktif</title>
<meta name="description" content="Prototaip interaktif platform penimbangan sisa makanan kantin sekolah Sisa Kantin: 6 skrin aplikasi telefon dan 6 papan pemuka web.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/prototype.css">
</head>
<body class="ix">
<header class="ix-hero">
  <div class="ix-wrap">
    <p class="ix-kicker">Prototaip · Data contoh</p>
    <h1>Sisa Kantin</h1>
    <p class="ix-lede">Platform penimbangan bagi Rangka Kerja Ekosistem Kelestarian untuk sisa makanan di kantin sekolah awam Malaysia. Pengusaha kantin dan Eco Warriors menimbang sisa menggunakan telefon. Sekolah, daerah dan KPM pula memantau kemajuan berbanding ambang 15%, sasaran 20% dan sasaran tinggi 25%, manakala data yang dikumpulkan menyokong pelaporan Penunjuk SDG 12.3.1(b).</p>
    <p class="ix-en">Clickable prototype of the Sisa Kantin canteen food-waste weighing platform.</p>
    <div class="ix-ctas">
      <a class="ix-cta" href="/${pages[0].slug}">Mula dengan aplikasi telefon</a>
      <a class="ix-cta ix-cta2" href="/${web[0].slug}">Buka papan pemuka</a>
    </div>
  </div>
</header>
<main class="ix-wrap">
  <section>
    <h2>Aplikasi telefon <span>Pengusaha kantin &amp; Eco Warriors · Mobile capture app</span></h2>
    <div class="ix-grid">${mobile.map(card).join('')}
    </div>
  </section>
  <section>
    <h2>Papan pemuka web <span>Sekolah · daerah · kebangsaan · Web dashboards</span></h2>
    <div class="ix-grid ix-grid-wide">${web.map(card).join('')}
    </div>
  </section>
  <footer class="ix-foot">
    <p><b>Mengenai prototaip ini.</b> Semua sekolah, angka dan tarikh ialah data contoh yang selaras dengan angka kerja rangka kerja ini (17.4% input makanan dibuang, RM3,720 bagi setiap sekolah setahun, kira-kira separuh daripadanya berlaku di dapur). Tiada data sebenar sekolah atau murid dipaparkan. Nama fasa mengikut draf pelan enam fasa (Januari 2027 – Jun 2031) yang masih dimuktamadkan.</p>
  </footer>
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, 'index.html'), index);

fs.copyFileSync(path.join(__dirname, 'dc-lite.js'), path.join(OUT, 'dc-lite.js'));
fs.copyFileSync(path.join(__dirname, 'prototype.css'), path.join(OUT, 'prototype.css'));
console.log('built', fs.readdirSync(OUT).length, 'files');
