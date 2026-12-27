"""Сквозная проверка CLAUDEOS в headless Chromium: python3 tests/e2e.py"""
import pathlib, sys
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
url = (root / "app/src/main/assets/index.html").as_uri()
shots = root / "shots"
shots.mkdir(exist_ok=True)
errors, fails = [], []

def check(name, cond):
    print(("OK   " if cond else "FAIL ") + name)
    if not cond:
        fails.append(name)

with sync_playwright() as p:
    b = p.chromium.launch()
    for label, size in (("phone", (390, 800)), ("small", (320, 560)), ("desk", (844, 390)), ("wide", (1280, 720))):
        pg = b.new_page(viewport={"width": size[0], "height": size[1]})
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
        pg.goto(url)
        pg.screenshot(path=shots / f"{label}-lock.png")
        pg.click("[data-unlock]")
        pg.wait_for_timeout(600)
        pg.screenshot(path=shots / f"{label}-home.png")
        ids = pg.evaluate("Object.keys(OS.apps)")
        pg.evaluate("OS.state.installed = Object.keys(OS.apps); OS.save(); OS.render()")
        for i in ids:
            pg.evaluate("i => OS.open(i)", i)
            pg.wait_for_timeout(350)
            pg.screenshot(path=shots / f"{label}-{i}.png")
            over = pg.evaluate("() => { const b = OS.top().body; return b.scrollWidth - b.clientWidth }")
            check(f"{label}: {i} не вылезает по ширине ({over})", over <= 1)
            if label in ("phone", "small"):
                check(f"{label}: {i} на весь экран", pg.evaluate("s => { const r = OS.top().el.getBoundingClientRect(); return Math.abs(OS.top().el.offsetWidth - s) <= 1 }", size[0]))
            spill = pg.evaluate("() => { const c = OS.top().body.querySelector('.stage .cells'); if (!c) return 0; const a = c.parentElement.getBoundingClientRect(), r = c.getBoundingClientRect(); return Math.max(a.top - r.top, r.bottom - a.bottom) }")
            check(f"{label}: {i} поле помещается ({spill})", spill <= 1)
            pg.evaluate("OS.top().destroy()")
        if label in ("phone", "desk"):
            fs = pg.evaluate("""() => { const f = OS.fs; const a = f.mkdir('/', 'A'), b = f.mkdir(a, 'B'); const x = f.create(a, 't.txt', '1');
              return [f.move(a, b), f.copy(x, a), f.move(x, b), !!f.get(b + '/t.txt'), f.remove(b), !!f.get('/Корзина/B'), f.create('/', '__proto__')] }""")
            check(f"{label}: файловые операции {fs}", fs[0] is None and fs[1] == "/A/t 2.txt" and fs[3] and fs[5] and fs[6] is None)
            check(f"{label}: калькулятор", pg.evaluate("[OS.calc('2+2×3'), OS.calc('(1+1)÷4'), Number.isNaN(OS.calc('2+'))]") == [8, 0.5, True])
            check(f"{label}: 2048", pg.evaluate("OS.merge2048([2,2,2,2])") == [[4, 4, 0, 0], 8])
            pg.evaluate("OS.open('notes', OS.fs.create('/Документы', 'n.txt'))")
            pg.fill("textarea", "привет <b>")
            pg.evaluate("OS.top().destroy()")
            pg.evaluate("OS.set('dark', true); OS.set('wall', 'night')")
            pg.reload()
            pg.click("[data-unlock]")
            check(f"{label}: всё сохраняется после перезапуска", pg.evaluate("OS.fs.get('/Документы/n.txt').c === 'привет <b>' && OS.state.dark && OS.state.wall === 'night'"))
            pg.evaluate("OS.open('store')")
            pg.evaluate("OS.uninstall('tetris')")
            pg.evaluate("OS.top().destroy(); OS.open('store')")
            pg.click("[data-store=tetris] >> text=Получить")
            pg.wait_for_timeout(1000)
            check(f"{label}: установка из магазина", pg.evaluate("OS.state.installed.includes('tetris')"))
            pg.evaluate("OS.open('calc')")
            for k in "7×6=":
                pg.click(f'[data-k="{k}"]')
            check(f"{label}: кнопки калькулятора", pg.inner_text("[data-out]") == "42")
            # поворот сохраняет открытые приложения
            pg.set_viewport_size({"width": size[1], "height": size[0]})
            pg.wait_for_timeout(500)
            check(f"{label}: поворот сохраняет окна", pg.evaluate("OS.wins.length") == 2 and pg.inner_text("[data-out]") == "42")
            pg.screenshot(path=shots / f"{label}-rotated.png")
            pg.evaluate("OS.home()")
            pg.screenshot(path=shots / f"{label}-rotated-home.png")
        pg.close()
    b.close()

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1000, "height": 700})
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(url)
    pg.click("[data-unlock]")
    pg.evaluate("OS.state.installed = Object.keys(OS.apps); OS.save(); OS.render()")
    for g in pg.evaluate("Object.keys(OS.apps).filter(i => OS.apps[i].game)"):
        pg.evaluate("g => OS.open(g)", g)
        for k in ["Space", "ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"] * 3:
            pg.keyboard.press(k)
        cell = pg.locator(".win [data-cell]").first
        if cell.count():
            cell.click()
        pg.wait_for_timeout(700)
        pg.click(".win >> text=Заново")
        pg.evaluate("OS.top().destroy()")
    check("игры принимают управление", not errors)
    pg.evaluate("OS.open('terminal')")
    for cmd in ("mkdir проект", "cd проект", 'echo привет > a.txt', "cp a.txt b.txt", "mv /Документы /x", "rm /Картинки"):
        pg.fill("[aria-label=Команда]", cmd)
        pg.press("[aria-label=Команда]", "Enter")
    check("терминал и защита системных папок", pg.evaluate("OS.fs.get('/проект/b.txt').c === 'привет' && OS.fs.isDir('/Документы') && OS.fs.isDir('/Картинки')"))
    head = pg.locator(".win .head")
    before = pg.evaluate("OS.top().el.offsetLeft")
    box = head.bounding_box()
    pg.mouse.move(box["x"] + box["width"] / 2, box["y"] + 10)
    pg.mouse.down()
    pg.mouse.move(box["x"] + box["width"] / 2 + 90, box["y"] + 40)
    pg.mouse.up()
    check("окно перетаскивается", pg.evaluate("OS.top().el.offsetLeft") == before + 90)
    pg.evaluate("OS.top().destroy(); OS.launchpad()")
    pg.fill("#layer input", "калькул")
    pg.click("#layer [data-open=calc]")
    check("поиск в Launchpad", pg.evaluate("OS.top().id") == "calc")
    pg.evaluate("OS.top().destroy()")
    pg.set_viewport_size({"width": 390, "height": 800})
    pg.wait_for_timeout(300)
    pg.click("#home [data-open=notes]", button="right")
    pg.click("text=Переместить в папку")
    pg.click("#layer >> text=📁 Игры")
    check("перенос в папку", "notes" in pg.evaluate("OS.state.folders[0].apps"))
    pg.click("[data-folder=f-games]")
    pg.click("#layer [data-open=snake]")
    check("запуск из папки", pg.evaluate("OS.top().id") == "snake")
    pg.evaluate("OS.home(); OS.set('pin', '1234'); OS.lock()")
    for d in "1111":
        pg.click(f".pin >> text={d}")
    locked = pg.evaluate("!document.querySelector('#lock').classList.contains('off')")
    for d in "1234":
        pg.click(f".pin >> text={d}")
    check("PIN-код", locked and pg.evaluate("document.querySelector('#lock').classList.contains('off')"))
    b.close()

check(f"нет ошибок JS {errors[:5]}", not errors)
print(f"\nПровалено: {len(fails)}")
sys.exit(1 if fails else 0)
