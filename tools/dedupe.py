"""Move repeated inline styles in the built pages into a shared stylesheet."""
import re, glob, os, collections

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site')
TPL_SPLIT = '<script type="text/x-dc-template"'
STYLE_RE = re.compile(r'<([a-zA-Z][\w-]*)(\s[^<>]*?)?\sstyle="([^"]*)"([^<>]*)>')
KEEP = ('height: 18px',)  # used by attribute selectors in prototype.css

pages = {f: open(f).read() for f in sorted(glob.glob(f'{SITE}/*.html')) if not f.endswith('index.html')}

def split(html):
    i = html.find(TPL_SPLIT)
    return (html, '') if i < 0 else (html[:i], html[i:])

counts = collections.Counter()
for html in pages.values():
    head, _ = split(html)
    for m in STYLE_RE.finditer(head):
        before, style, after = m.group(2) or '', m.group(3), m.group(4) or ''
        if 'class=' in before or 'class=' in after or '{{' in style or any(k in style for k in KEEP):
            continue
        counts[style] += 1

common = [s for s, n in counts.items() if n >= 2 and len(s) > 24]
common.sort(key=lambda s: -counts[s] * len(s))
names = {s: f's{i}' for i, s in enumerate(common)}

def repl(m):
    tag, before, style, after = m.group(1), m.group(2) or '', m.group(3), m.group(4) or ''
    if style in names and 'class=' not in before and 'class=' not in after:
        return f'<{tag}{before} class="{names[style]}"{after}>'
    return m.group(0)

saved = 0
for f, html in pages.items():
    head, tail = split(html)
    new = STYLE_RE.sub(repl, head) + tail
    saved += len(html) - len(new)
    open(f, 'w').write(new)

css = '\n'.join(f'.{n}{{{s}}}' for s, n in names.items())
with open(f'{SITE}/prototype.css', 'a') as fh:
    fh.write('\n\n/* shared screen styles (generated) */\n' + css + '\n')
print(f'{len(names)} shared styles, saved {saved} bytes')
