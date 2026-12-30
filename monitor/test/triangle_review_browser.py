"""Actual verified archive endpoint in local Chromium; no public RPC or trade."""
import json,os,subprocess,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(os.environ["DASHBOARD_EVIDENCE"])
CHROMIUM=os.environ["CHROMIUM_EXECUTABLE"]
def main():
 OUT.mkdir(parents=True,exist_ok=False)
 script="""import {makeServer} from './monitor/server.mjs';
 const server=makeServer({scanFn:async()=>{throw Error('Live request prohibited in archive QA');}});
 server.listen(0,'127.0.0.1',()=>console.log(server.address().port));"""
 p=subprocess.Popen(['node','--input-type=module','-e',script],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  port=int(p.stdout.readline().strip());base=f"http://127.0.0.1:{port}"
  reports=[]
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path=CHROMIUM,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
   for w,h in [(390,844),(1440,900)]:
    ctx=browser.new_context(viewport={"width":w,"height":h});page=ctx.new_page()
    unexpected=[];errors=[];paths=[]
    def guard(route):
     u=route.request.url
     if u.startswith(base+'/') and '/api/scan' not in u:
      paths.append(u[len(base):]);route.continue_()
     else:unexpected.append(u);route.abort()
    ctx.route('**/*',guard);page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base)
    expect(page.locator('#triangle-status')).to_contain_text('3 completed observations, 1 unavailable')
    host=page.locator('#triangle-review')
    expect(host).to_contain_text('All 81 recorded quotes had negative gross spread')
    expect(host.locator('.triangle-sample')).to_have_count(4)
    expect(host).to_contain_text('Offline reclassification: 22 original assessment(s)')
    expect(host).to_contain_text('USDC → cbETH → WETH → USDC')
    expect(host).to_contain_text('167.772091')
    expect(host.locator('.triangle-sample .triangle-path')).to_have_count(3)
    six=host.locator('.six-family-review')
    expect(six).to_contain_text('32 total expanded quotes; repeats are not added to the original 81')
    expect(six).to_contain_text('123.214 s')
    expect(six).to_contain_text('186 historical RPC reads')
    six.get_by_text('Compare additional paths & evidence',exact=True).click()
    expect(six.locator('.triangle-path')).to_have_count(2)
    expect(six).to_contain_text('-7.122567 USDC')
    expect(six).to_contain_text('-0.714146 USDC')
    expect(six).to_contain_text('cf800fc31ab9735fe125bfc387e40511794628bdff726ea3cbfe36d997cd0701')
    expect(six).to_contain_text('10240')
    expect(host.locator('.triangle-sample').nth(2)).to_contain_text('Report unavailable')
    host.locator('.triangle-sample').nth(3).get_by_text('Coverage & evidence',exact=True).click()
    expect(host).to_contain_text('Original stored assessment mismatch: 22 route(s)')
    expect(host).to_contain_text('2682')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert not unexpected and not errors,(unexpected,errors)
    assert '/api/triangle-review' in paths and '/api/scan' not in paths
    page.locator('#triangle-status').scroll_into_view_if_needed()
    page.screenshot(path=str(OUT/f'archive-{w}.png'),full_page=True,animations='disabled')
    page.locator('#triangle-refresh').click()
    expect(page.locator('#triangle-status')).to_contain_text('3 completed observations, 1 unavailable')
    assert paths.count('/api/triangle-review')==2 and not unexpected
    reports.append({"width":w,"paths":paths,"errors":errors,"unexpected":unexpected,"status":"pass"})
    ctx.close()
   browser.close()
  (OUT/'results.json').write_text(json.dumps(reports,indent=2));print('actual archive dashboard pass',len(reports))
 finally:
  p.terminate()
  try:p.wait(timeout=5)
  except subprocess.TimeoutExpired:p.kill();p.wait()
if __name__=='__main__':main()
