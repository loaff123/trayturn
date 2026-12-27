"""Run the same interaction tests on a staged project subpath and the published site."""
import argparse
import csv
import io
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import sys
import tempfile
from threading import Thread
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

sys.path.insert(0, str(Path(__file__).resolve().parent))
from release import WEB, ROOT, get


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def check(browser,url,w,h,out):
    page=browser.new_page(viewport=dict(width=w,height=h),has_touch=w<=390)
    page.set_default_timeout(10000)
    errors=[]
    seen=set()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type in ('warning','error') else None)
    page.on('requestfailed',lambda r:errors.append(r.url) if r.failure!='net::ERR_ABORTED' else None)
    page.on('response',lambda r:seen.add(r.url) if r.ok or r.status==304 else errors.append(str(r.status)))
    L=page.locator

    def click(id):
        L('#'+id).click()

    def check_layout():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not page.evaluate("""[...document.querySelectorAll('button,select,input,textarea')].some(
        e=>e.offsetWidth>0 && !(e.textContent.trim() || e.labels?.length || e.getAttribute('aria-label')))""")
        assert L('#orders button').count()>0
        assert L('#grid button').count()>0

    def ready(text):
        expect(L('#work')).to_be_visible()
        expect(L('#stats')).to_contain_text(text)
        check_layout()

    def download(id):
        with page.expect_download() as d:
            click(id)
        return d.value.path().read_text()

    def sample(name):
        L('#sample').select_option(name)
        expect(L('#work')).to_be_visible()
        check_layout()

    def fixture(name):
        return json.loads(get('evidence/'+name+'.json'))

    def verify_csv(name):
        r=fixture(name)
        expected=(r['alternative'] or r['balance'])['trays']
        pairs=list(csv.reader(io.StringIO(download('save'))))
        assert pairs[0]==['tray','first','second','third','locked']
        assert pairs[1:]==[[t['id'],*t['codes'],str(int(t['locked']))] for t in expected]

    page.goto(url,wait_until='networkidle')
    for lang,title in [('en','10 trays'),('zh','10 盘')]:
        ready(title)
        assert L('html').get_attribute('lang').startswith(lang)
        assert L('.cup').first.evaluate("e=>getComputedStyle(e).backgroundColor")!='rgba(0, 0, 0, 0)'
        page.evaluate('window.scrollTo(0,0)')
        page.screenshot(path=out/f'{lang}-{w}.png',full_page=True)
        L('#lang').press('Enter')
    expect(L('#badge')).to_have_text('Optimal balance')
    assert L('#metrics strong').all_text_contents()==['48 → 15','15 → 3']
    assert download('source')==get('examples/citrus.csv').decode()
    assert json.loads(download('report'))==fixture('citrus')
    verify_csv('citrus')
    L('[data-pos="0,1"]').press('Enter')
    page.keyboard.press('ArrowDown')
    expect(L('[data-pos="2,1"]')).to_be_focused()
    expect(L('#focus')).to_have_text('T01, T02')
    assert L('tr.lit').count()==2
    click('initial')
    assert L('tr.lit').count()==3
    click('slot')
    click('suggested')
    assert L('#grid button').all_text_contents()==['2']*15
    click('next')
    L('[data-i="2"]').press('Space')
    ready('3 fixed')
    expect(L('[data-i="2"]')).to_be_focused()
    expect(L('[data-i="2"]')).to_have_attribute('aria-pressed','true')
    assert 'T03,314,526,842,1' in download('save')
    page.emulate_media(media='print')
    assert L('#cards .ticket:visible').count()==7
    assert 'T03' not in L('#cards').inner_text()
    page.emulate_media(media='screen')
    click('base')
    assert 'T03,314,526,842,1' in L('#data').input_value()
    page.keyboard.press('Escape')
    sample('seven')
    assert L('#orders tbody tr').count()==21
    verify_csv('seven')
    sample('split')
    expect(L('#count')).to_contain_text('6 of 15')
    expect(L('#missing')).to_be_visible()
    sample('trade')
    verify_csv('trade')
    expect(L('#badge')).to_have_text('Protected optimum')
    expect(L('#notice')).to_contain_text('100–101')
    L('#notice button').click()
    for k in ('save','print','base'):
        expect(L('#'+k)).to_be_disabled()
    assert not L('#cards .ticket').count()
    L('#notice button').press('Enter')
    verify_csv('trade')
    sample('custom')
    ready('3 fixed')
    click('edit')
    head='tray,first,second,third,locked\n'
    L('#data').fill(head+'P,100,100,101,1')
    click('run')
    expect(L('#error')).to_contain_text('distinct')
    assert L('dialog').is_visible()
    L('#data').fill(head+'P,100,103,101,1')
    click('run')
    ready('1 fixed')
    expect(L('#print')).to_be_disabled()
    assert download('save')==head+'P,100,103,101,1\n'
    click('edit')
    big=head+''.join(f'P{i},100,101,{102+i%14},0\n' for i in range(120))
    L('#data').fill(big)
    click('run')
    ready('120 trays')
    assert L('#grid button').count()==240
    L('[data-i="119"]').click()
    sample('citrus')
    ready('2 fixed')
    page.reload(wait_until='networkidle')
    ready('10 trays')
    assert all(u.startswith(url) for u in seen)
    assert {url+x for x in ('style.css','samples.mjs','app.mjs','format.mjs')}<=seen
    assert not errors,errors
    print('PASS',w,h,'languages, layout, keyboard, trace, locks, print layout, guard, CSV, JSON, error recovery, stress',flush=True)
    page.close()


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('output',type=Path)
    ap.add_argument('--live',action='store_true')
    args=ap.parse_args()
    args.output.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
        if args.live:
            url='https://loaff123.github.io/trayturn/'
        else:
            stage=Path(temp)/'trayturn'
            stage.mkdir()
            for f in WEB:
                shutil.copyfile(ROOT/f,stage/f)
            srv=ThreadingHTTPServer(('127.0.0.1',0),lambda *a:Quiet(*a,directory=temp))
            Thread(target=srv.serve_forever,daemon=True).start()
            url=f'http://127.0.0.1:{srv.server_port}/trayturn/'
        for f in WEB:
            if f!='.nojekyll':
                with urlopen(url+('' if f=='index.html' else f),timeout=25) as r:
                    assert r.read()==get(f),f
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
        print(url,browser.version,flush=True)
        for w,h in [(1366,900),(390,844),(320,720),(768,1024)]:
            check(browser,url,w,h,args.output)
        browser.close()
        if not args.live:
            srv.shutdown()
            srv.server_close()


if __name__=='__main__':
    main()
