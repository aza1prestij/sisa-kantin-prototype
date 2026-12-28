import http.server, threading, os, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site')

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)
    def translate_path(self, path):
        p = path.split('?')[0]
        if p != '/' and '.' not in os.path.basename(p):
            path = p + '.html'
        return super().translate_path(path)
    def log_message(self, *a):
        pass

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8765), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
B = 'http://127.0.0.1:8765'
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots')
os.makedirs(out, exist_ok=True)

with sync_playwright() as p:
    br = p.chromium.launch()
    errors = []
    pg = br.new_page(viewport={'width': 1360, 'height': 1000})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    pg.route('**/fonts.gstatic.com/**', lambda r: r.abort())
    pages = ['m01-sign-in','m02-today','m03-weigh','m04-plate-station','m05-menu','m06-review',
             'w07-school-overview','w08-dishes','w09-completeness','w10-district','w11-gates','w12-sdg-export']
    for s in pages:
        r = pg.goto(f'{B}/{s}')
        assert r.status == 200, s
        pg.wait_for_timeout(150)
        h = pg.evaluate("document.querySelector('#dc-root').innerHTML.length")
        print(s, 'ok', h)
    # interactions
    pg.goto(f'{B}/m03-weigh')
    pg.get_by_role('button', name='Pinggan').click()
    print('stage pressed:', pg.get_by_role('button', name='Pinggan').get_attribute('aria-pressed'))
    pg.goto(f'{B}/m04-plate-station')
    pg.get_by_role('button', name='Tambah satu').click()
    pg.get_by_role('button', name='Tambah satu').click()
    print('trays after +2:', pg.inner_text('#dc-root span[style*="56px"]'))
    pg.screenshot(path=f'{out}/m04.png')
    # link navigation
    pg.goto(f'{B}/m02-today')
    pg.get_by_role('link', name='Timbang sekarang').click()
    print('nav to:', pg.url)
    pg.goto(f'{B}/w10-district'); pg.screenshot(path=f'{out}/w10.png', full_page=True)
    pg.goto(f'{B}/'); pg.wait_for_timeout(1500); pg.screenshot(path=f'{out}/index.png', full_page=True)
    m = br.new_page(viewport={'width': 390, 'height': 844})
    m.route('**/fonts.g*/**', lambda r: r.abort())
    m.goto(f'{B}/m02-today'); m.screenshot(path=f'{out}/m02-phone.png')
    m.goto(f'{B}/w07-school-overview'); m.screenshot(path=f'{out}/w07-phone.png', full_page=True)
    print('page errors:', errors)
    br.close()
srv.shutdown()
