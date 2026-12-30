"""Optional real Chromium dashboard regression. No external data or wallet.

Set CHROMIUM_EXECUTABLE to a locally installed Chromium binary and install the
Python Playwright package. The scanner responses in this test are deterministic
fixtures intercepted at /api/scan; the actual local server still serves the
HTML/CSS/JS and read-only history endpoint. Screenshots are test artifacts.
"""
import json
import os
import socket
import subprocess
import tempfile
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
CHROMIUM = os.environ.get("CHROMIUM_EXECUTABLE")
evidence = Path(os.environ["DASHBOARD_EVIDENCE"]) if "DASHBOARD_EVIDENCE" in os.environ else None

def fixture(net=None, *, partial=False):
    return {
        "mode": "read_only", "chainId": 8453, "status": "partial" if partial else "complete",
        "block": {"number": "77174809", "hash": "0x"+"ab"*32, "timestamp": "2026-12-30T10:00:00.000Z"},
        "scannedAt": "2026-12-30T10:00:03.000Z", "inputUsdc":"1000.0",
        "assumptions":{"loanFeeBps": "5" if net is not None else None, "gasUsdc": "1.0" if net is not None else None},
        "loanFeeReference":{"status":"observed","basisPoints":"5","provider":"Aave V3"},
        "routes":[
            {"buy":"Uniswap V3 · 0.05%", "sell":"Aerodrome · volatile", "status":"quoted", "outputUsdc":"1010.0", "grossSpreadUsdc":"10.0", "estimatedNetUsdc":net},
            {"buy":"Aerodrome · volatile", "sell":"Uniswap V3 · 0.05%", "status": "unavailable" if partial else "quoted", "outputUsdc":"1000.0", "grossSpreadUsdc":"0.0", "estimatedNetUsdc":None if net is None else "-1.5", "reason":"Test fixture: no usable quote"}
        ]
    }

def screen(page, name):
    if evidence:
        evidence.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(evidence / (name+".png")), full_page=True)

def main():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0));port=sock.getsockname()[1]
    env={**os.environ, "PORT":str(port)}
    with tempfile.TemporaryDirectory() as work:
        proc=subprocess.Popen(["node",str(ROOT/"monitor/server.mjs")],cwd=work,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
        url=f"http://127.0.0.1:{port}"
        try:
            for _ in range(80):
                try:
                    urllib.request.urlopen(url,timeout=.4).close();break
                except OSError:time.sleep(.1)
            else:raise AssertionError("Local server not ready")
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=CHROMIUM,args=["--no-sandbox"])
                for width,height in [(320,780),(390,844),(768,900),(1440,900)]:
                    page=browser.new_page(viewport={"width":width,"height":height})
                    page_errors=[];calls=[]
                    page.on("pageerror",lambda exc:page_errors.append(str(exc)))
                    response=fixture();pending=[]
                    def answer(route):
                        calls.append(route.request.url)
                        if len(calls)==1:
                            pending.append(route)
                        else:
                            route.fulfill(status=200,content_type="application/json",body=json.dumps(response))
                    page.route("**/api/scan?*",answer)
                    page.goto(url)
                    expect(page.locator("#history")).to_contain_text("No usable recorded")
                    page.locator("#amount").fill("100001")
                    page.locator("#scan-button").click()
                    assert calls==[], "Malformed amount triggered network"
                    assert not page.locator("#amount").evaluate("(el)=>el.validity.valid")
                    page.locator("#amount").fill("1000")
                    with page.expect_request("**/api/scan?*"):
                        page.locator("#scan-button").click()
                    expect(page.locator("#scan-button")).to_be_disabled()
                    expect(page.locator("#amount")).to_be_disabled()
                    page.locator("#scan").dispatch_event("submit")
                    if not pending:page.wait_for_timeout(50)
                    assert len(calls)==1 and len(pending)==1
                    pending[0].fulfill(status=200,content_type="application/json",body=json.dumps(response))
                    expect(page.locator("#status")).to_contain_text("Net estimate withheld")
                    expect(page.locator("#quotes")).to_contain_text("+10.0")
                    expect(page.locator("#quotes")).to_contain_text("Unknown")
                    expect(page.locator("#block")).to_contain_text("2026-12-30")
                    expect(page.locator("#snapshot-context")).to_contain_text("Not entered")
                    assert page.locator("#quotes .neutral").inner_text()=="0.0"
                    page.locator("#amount").fill("2000")
                    expect(page.locator("#status")).to_contain_text("previous snapshot")
                    expect(page.locator("#snapshot-context")).to_contain_text("1000.0 USDC")
                    page.locator("#amount").fill("1000")
                    expect(page.locator("#status")).to_contain_text("Net estimate withheld")
                    assert not page.evaluate("document.documentElement.scrollWidth > innerWidth")
                    screen(page,f"fixture-unknown-{width}")
                    response=fixture("8.5",partial=True)
                    page.locator("#fee").fill("5")
                    page.locator("#gas").fill("1")
                    page.locator("#scan-button").click()
                    expect(page.locator("#status")).to_contain_text("1 of 2 routes quoted")
                    expect(page.locator("#snapshot-context")).to_contain_text("5 bps")
                    expect(page.locator("#quotes")).to_contain_text("+8.5")
                    expect(page.locator("#quotes")).to_contain_text("Quote unavailable")
                    assert not page.evaluate("document.documentElement.scrollWidth > innerWidth")
                    screen(page,f"fixture-partial-{width}")
                    response={"mode":"invalid","routes":[]}
                    page.locator("#scan-button").click()
                    expect(page.locator("#status")).to_contain_text("Unrecognized market response")
                    expect(page.locator("#snapshot-context")).to_be_hidden()
                    expect(page.locator("#scan-button")).to_be_enabled()
                    assert not page_errors,page_errors
                    assert len(calls)==3,calls
                    print(f"PASS viewport {width}x{height}: validation, duplicate-scan guard, exact snapshot binding, unknown/zero costs, partial and malformed recovery, history, no overflow or page errors")
                    page.close()
                browser.close()
        finally:
            proc.terminate()
            try:proc.wait(timeout=8)
            except subprocess.TimeoutExpired:proc.kill();proc.wait()
if __name__=="__main__":main()
