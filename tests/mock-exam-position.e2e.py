"""
Browser E2E for last-viewed-question restore on the mock exam page.

Runs against a built app (`next start`) and stubs ONLY the backend attempt API
with an in-memory fake that persists answers the way the real one does.

  BASE_URL=http://localhost:3120 python3 tests/mock-exam-position.e2e.py
"""
import json, os, re, sys, time
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:3120")
ATTEMPT = "3b241101-e2bb-4255-8caf-4136c566a962"
N = 100
# Fixed server deadline: 10 of the 100 minutes have already elapsed, so a timer that
# resets on reload would show ~6000s instead of ~5400s.
EXPIRES_MS = int(time.time() * 1000) + 90 * 60 * 1000
KEY = f"mock-attempt-position:{ATTEMPT}"

server = {"answers": {}, "review": {}, "visited": {}, "saves": 0, "gets": 0}

def questions():
    return [{
        "id": f"00000000-0000-4000-8000-{i:012d}", "question": f"Question text {i + 1}",
        "options": ["A opt", "B opt", "C opt", "D opt"], "difficulty": "medium", "position": i + 1,
        "visited": server["visited"].get(i, False), "markedForReview": server["review"].get(i, False),
        "selectedIndex": server["answers"].get(i), "subject_id": "s", "slo_reference": "X-1",
    } for i in range(N)]

def handle(route):
    req = route.request
    url = req.url
    if re.search(rf"/api/mock-tests/attempts/{ATTEMPT}$", url) and req.method == "GET":
        server["gets"] += 1
        data = {"attempt": {"id": ATTEMPT, "started_at": "2026-01-01T00:00:00Z",
                            "expires_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(EXPIRES_MS / 1000)),
                            "status": "in_progress"},
                "test": {"title": "ECAT Pre-Engineering Mock", "duration_seconds": 6000}, "questions": questions()}
        return route.fulfill(status=200, content_type="application/json", body=json.dumps({"data": data}))
    if url.endswith(f"/api/mock-tests/attempts/{ATTEMPT}/answers") and req.method == "POST":
        p = json.loads(req.post_data)
        i = int(p["questionId"][-12:])
        server["answers"][i] = p["selectedIndex"]; server["review"][i] = p["markedForReview"]; server["visited"][i] = True
        server["saves"] += 1
        return route.fulfill(status=200, content_type="application/json", body='{"data":{"saved":true}}')
    return route.continue_()

results = []
def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{detail}]" if detail and not cond else ""))

def qlabel(page):
    page.wait_for_selector("text=/Question \\d+ of 100/")
    return page.locator("span.font-bold", has_text=re.compile(r"Question \d+ of 100")).first.inner_text()

def goto_exam(ctx):
    page = ctx.new_page()
    page.route("**/api/mock-tests/**", handle)
    page.goto(f"{BASE}/mock-tests/attempt/{ATTEMPT}")
    qlabel(page)
    return page

def timer_secs(page):
    t = page.locator('[role="timer"]').inner_text().split()[0]
    m, s = t.split(":"); return int(m) * 60 + int(s)

def jump(page, n):  # palette button, 1-based
    page.get_by_role("button", name=re.compile(rf"^Question {n}(,|$)")).click()

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context()
    page = goto_exam(ctx)

    check("fresh attempt opens on question 1", qlabel(page) == "Question 1 of 100")

    # 1. Q35 + answer, reload
    jump(page, 35)
    page.get_by_role("radio").nth(2).click()  # answer C on Q35
    page.wait_for_selector("text=All changes saved")
    before = timer_secs(page)
    page.reload(); lbl = qlabel(page)
    check("Q35 restored after reload", lbl == "Question 35 of 100", lbl)
    check("saved answer on Q35 still selected after reload",
          page.get_by_role("radio").nth(2).get_attribute("aria-checked") == "true")
    check("palette marks Q35 as the active step",
          page.get_by_role("button", name=re.compile(r"^Question 35,")).get_attribute("aria-current") == "step")

    # 6. timer continues, not reset
    after = timer_secs(page)
    check("timer continues from existing deadline (no reset)",
          after <= before and before - after < 15 and 5300 < after < 5460, f"{before}->{after}")

    # 2. Q60, leave page, resume
    jump(page, 60)
    page.goto(f"{BASE}/mock-tests")
    page.wait_for_load_state()
    page.goto(f"{BASE}/mock-tests/attempt/{ATTEMPT}")
    lbl = qlabel(page)
    check("Q60 restored after leaving and resuming", lbl == "Question 60 of 100", lbl)

    # 3. change answers, refresh, answers correct
    page.get_by_role("radio").nth(0).click()  # A on Q60
    jump(page, 35); page.get_by_role("radio").nth(3).click()  # change Q35 C -> D
    page.wait_for_selector("text=All changes saved")
    page.reload(); qlabel(page)
    check("changed answer on Q35 persisted (D)", page.get_by_role("radio").nth(3).get_attribute("aria-checked") == "true"
          and page.get_by_role("radio").nth(2).get_attribute("aria-checked") == "false")
    jump(page, 60)
    check("answer on Q60 persisted (A)", page.get_by_role("radio").nth(0).get_attribute("aria-checked") == "true")

    # 4. two tabs stay in sync
    tab_b = goto_exam(ctx)
    check("second tab opens on the saved position", qlabel(tab_b) == "Question 60 of 100", qlabel(tab_b))
    jump(page, 80)
    tab_b.wait_for_selector("text=Question 80 of 100", timeout=3000)
    check("tab B follows tab A to Q80", qlabel(tab_b) == "Question 80 of 100")
    jump(tab_b, 12)
    page.wait_for_selector("text=Question 12 of 100", timeout=3000)
    check("tab A follows tab B to Q12", qlabel(page) == "Question 12 of 100")
    tab_b.close()

    # 5. invalid saved index -> question 1
    for bad in ["999", "100", "-3", "abc", "", "2.5", "NaN"]:
        page.evaluate("([k,v]) => localStorage.setItem(k, v)", [KEY, bad])
        page.reload(); lbl = qlabel(page)
        check(f"invalid saved index {bad!r} opens question 1", lbl == "Question 1 of 100", lbl)
    page.evaluate("(k) => localStorage.removeItem(k)", KEY)
    page.reload()
    check("no saved index opens question 1", qlabel(page) == "Question 1 of 100")

    # storage unavailable -> still loads on Q1
    ctx2 = browser.new_context()
    ctx2.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})")
    pg = goto_exam(ctx2)
    check("blocked localStorage: exam still loads on question 1", qlabel(pg) == "Question 1 of 100")
    jump(pg, 5)
    check("blocked localStorage: navigation still works", qlabel(pg) == "Question 5 of 100")

    # backend state untouched by position logic: only answer saves, never extra scoring calls
    check("answers saved to backend were not altered by position logic", server["answers"].get(34) == 3 and server["answers"].get(59) == 0)
    browser.close()

failed = [n for n, ok in results if not ok]
print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
sys.exit(1 if failed else 0)
