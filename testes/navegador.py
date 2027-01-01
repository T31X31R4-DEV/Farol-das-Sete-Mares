"""NIVEL=0, 1 ou 2 escolhe a dificuldade (padrão 1).
Joga no navegador de verdade: 2 equipes, 3 pessoas. python3 testes/navegador.py [pasta das fotos]"""
import json, os, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); FOTOS = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(); D = tempfile.mkdtemp(); U = "http://127.0.0.1:18200"
srv = subprocess.Popen(["node", R + "/servidor.js"], env=dict(os.environ, DADOS=D, PORTA="18200")); time.sleep(1); ok = 0
def confere(n, c, x=""):
    global ok
    if not c: raise SystemExit(f"FALHOU {n}: {x}")
    ok += 1; print("  ok ", n)
def segredo(eq):
    time.sleep(3.3); p = json.load(open(D + "/partidas.json"))[0]; return next(e for e in p["equipes"] if e["nome"] == eq)
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--no-sandbox"]); erros = []
        def pg(w=1366, h=650):
            q = b.new_context(viewport={"width": w, "height": h}, locale="pt-BR").new_page(); q.on("pageerror", lambda e: erros.append(str(e))); q.on("console", lambda m: m.type == "error" and erros.append(m.text)); q.on("dialog", lambda d: d.accept()); return q
        sobras = []
        MEDE = "() => { const f = [], d = document.documentElement; if (d.scrollHeight > innerHeight + 1) f.push('página +' + (d.scrollHeight - innerHeight)); for (const s of ['.meio', '.esq', '.perto', '.entrada main', '.sala-espera', '.equipes', '.result', '.rank']) { const e = document.querySelector(s); if (e && e.scrollHeight > e.clientHeight + 2) f.push(s + ' +' + (e.scrollHeight - e.clientHeight)); } const c = document.querySelector('.cena'); if (c) f.cena = c.clientHeight; if (c && c.clientHeight < 230) f.push('cena baixa ' + c.clientHeight); return f; }"
        def foto(q, n):
            q.screenshot(path=f"{FOTOS}/{n}.png")
            if q.viewport_size["width"] > 1000: sobras.extend(f"{n}: {x}" for x in q.evaluate(MEDE))
        ana, bia, caio = pg(), pg(390, 800), pg()
        ana.goto(U); ana.wait_for_timeout(500); foto(ana, "00-entrada")
        f = ana.locator("form").first; f.locator("[name=nome]").fill("Ana"); f.locator("[name=equipe]").fill("Gaivotas"); f.locator("[name=nivel]").select_option(os.environ.get("NIVEL", "1")); f.locator("button").click(); cod = ana.locator(".codigo").inner_text()
        for q, n, eq in ((bia, "Bia", "Gaivotas"), (caio, "Caio", None)):
            q.goto(f"{U}/?partida={cod}"); f = q.locator("form").first; f.locator("[name=nome]").fill(n); q.wait_for_selector(".escolha input")
            if n == "Bia": foto(bia, "01-entrada-celular")
            if eq: f.get_by_label(eq).check()
            else: f.locator("[name=nova]").fill("<b>Corsários</b>")
            f.locator("button.forte").click(); q.wait_for_selector(".espera")
        caio.locator(".conversa input").fill("Vamos ganhar <img src=x onerror=alert(1)>"); caio.get_by_role("tab", name="Todos").click(); caio.locator(".conversa form button").click()
        ana.get_by_role("tab", name="Todos").click(); ana.wait_for_selector("text=Vamos ganhar"); confere("chat geral chega à outra equipe, como texto", ana.locator(".falas img").count() == 0); foto(ana, "02-espera")
        ana.get_by_role("button", name="Começar com 2 equipes").click()
        for q in (ana, bia, caio): q.wait_for_selector(".jogo")
        abre = lambda q, n: q.locator(".objetos button", has_text=n).first.click()
        forte = lambda q: q.locator(".folha button.forte").last.click()
        s = segredo("Gaivotas")["estado"]; foto(ana, "10-porao")
        abre(ana, "Bote"); forte(ana); ana.wait_for_selector(".folha svg"); ana.wait_for_timeout(300); foto(ana, "11-bote")
        bia.wait_for_timeout(300); confere("quem está no celular vê onde a colega mexe", "Ana" in bia.locator(".objetos").inner_text())
        abre(bia, "Caixote"); forte(bia); bia.wait_for_selector(".folha svg"); bia.wait_for_timeout(200); foto(bia, "12-caixote-celular"); bia.locator(".fecha").click()
        ana.get_by_role("tab", name="Equipe").click(); ana.locator(".conversa input").fill("a verde estava no caixote"); ana.locator(".conversa form button").click(); caio.wait_for_timeout(300)
        caio.get_by_role("tab", name="Equipe").click(); confere("conversa da equipe não vaza", "caixote" not in caio.locator(".falas").inner_text())
        ana.locator(".fecha").click(); abre(ana, "Porta"); som = lambda q: q.evaluate("async () => { const m = await import(document.querySelector('script[type=module]').src.replace('app.js', 'som.js')); let r = 0, p = 0, x; for (let i = 0; i < 12; i++) { x = m.medida(); r += (x.rms || 0) / 12; p = Math.max(p, x.pico || 0); await new Promise(f => setTimeout(f, 60)); } return { ...x, rms: +r.toFixed(4), pico: +p.toFixed(3), filtro: Math.round(x.filtro) }; }")
        ana.wait_for_timeout(6500); calmo = som(ana); ana.locator(".folha input").fill("0" * len(s["ordem"])); forte(ana); ana.wait_for_selector(".retorno.erro"); ana.wait_for_timeout(500); errado = som(ana); colega = som(bia); rival = som(caio)
        print("   som: calmo", calmo, "\n   errado", errado); confere("o fundo escurece no erro, para a equipe toda e só para ela", calmo["humor"] == "calmo" and errado["humor"] == "errado" and colega["humor"] == "errado" and rival["humor"] == "calmo" and errado["filtro"] < calmo["filtro"], (calmo, errado, colega, rival))
        confere("a trilha toca, sem saturar", calmo["rms"] > .003 and max(calmo["pico"], errado["pico"]) < .98, (calmo, errado))
        senha = "".join(str(next(x["n"] for x in s["boias"] if x["cor"] == c)) for c in s["ordem"]); ana.locator(".folha input").fill(senha); forte(ana)
        ana.wait_for_selector("h1:has-text('Cozinha')"); ana.wait_for_timeout(700); certo = som(ana); print("   certo", certo); confere("o fundo clareia no acerto", certo["humor"] == "certo" and certo["filtro"] > calmo["filtro"] and certo["pico"] < .98, certo)
        ana.get_by_role("button", name="Som ligado").click(); ana.wait_for_timeout(1500); confere("desligar o som silencia", som(ana)["rms"] < .001); ana.get_by_role("button", name="Som desligado").click(); bia.wait_for_selector("h1:has-text('Cozinha')"); confere("a equipe inteira muda de sala; a outra não", caio.locator("h1").inner_text() == "Porão dos botes")
        s = segredo("Gaivotas")["estado"]; foto(ana, "20-cozinha"); n = [q.locator(".bilhete").all_text_contents() for q in (ana, bia)]; confere("bilhetes repartidos", len(n[0]) == 2 and len(n[1]) == 2 and not set(n[0]) & set(n[1]), n)
        bia.get_by_role("button", name="Bilhetes").click(); bia.wait_for_timeout(200); foto(bia, "21-bilhetes-celular")
        abre(ana, "Fogão"); [ana.get_by_role("button", name=f"Aumentar {k}").click() for k, v in s["fogo"].items() for _ in range(v)]; foto(ana, "22-fogao"); forte(ana); ana.wait_for_timeout(300)
        ana.locator(".fecha").click(); abre(ana, "Janela"); ana.wait_for_timeout(200); foto(ana, "23-janela"); ana.locator(".fecha").click(); abre(ana, "Porta"); ana.locator(".folha input").fill(s["palavra"].lower()); forte(ana); ana.wait_for_selector("h1:has-text('Casa')")
        s = segredo("Gaivotas")["estado"]; foto(ana, "30-maquinas")
        for o in ("Botas", "Armário"): abre(ana, o); forte(ana); ana.wait_for_timeout(200); ana.locator(".fecha").click()
        abre(ana, "Quadro"); forte(ana); ana.wait_for_selector(".trilho")
        for i, c in enumerate(s["ordem"]): ana.locator(".trilho").nth(1).locator("button", has_text=c).click(); ana.locator(".trilho").first.locator("button").nth(i).click(); ana.wait_for_timeout(120)
        foto(ana, "31-cabos"); forte(ana); ana.wait_for_timeout(200); ana.locator(".fecha").click(); abre(ana, "Válvulas")
        for i in s["certas"]: ana.locator(".trilho button").nth(i).click(); ana.wait_for_timeout(120)
        foto(ana, "32-valvulas"); ana.locator(".fecha").click(); abre(ana, "Escotilha"); forte(ana); ana.wait_for_selector("h1:has-text('Quarto')")
        s = segredo("Gaivotas")["estado"]; foto(ana, "40-quarto"); abre(ana, "Relógio")
        for _ in range(s["hora"] // 60): ana.get_by_role("button", name="+1 h").click()
        for _ in range(s["hora"] % 60 // 5): ana.get_by_role("button", name="+5 min").click()
        foto(ana, "41-relogio"); forte(ana); ana.wait_for_timeout(200); ana.locator(".fecha").click(); abre(ana, "Retrato"); foto(ana, "42-navio"); ana.locator(".fecha").click(); abre(ana, "Carta")
        for _ in range(s["k"]): ana.get_by_role("button", name="Uma casa a mais").click()
        foto(ana, "43-disco"); ana.locator(".fecha").click(); abre(ana, "Estante")
        for i, l in enumerate(s["seq"]):
            if i == 3: foto(ana, "44-livros")
            ana.locator(".livro", has_text=l).click(); ana.wait_for_timeout(120)
        ana.wait_for_selector("h1:has-text('rádio')"); s = segredo("Gaivotas")["estado"]; foto(ana, "50-radio"); abre(ana, "Rádio"); ana.locator(".folha input").fill(str(s["freq"])); forte(ana); ana.wait_for_selector(".lampada"); ana.get_by_role("button", name="Ouvir").click()
        ana.wait_for_selector(".lampada.on"); foto(ana, "51-morse"); ana.locator(".fecha").click(); abre(ana, "Teletipo"); ana.locator(".folha input").fill(s["palavra"]); forte(ana); ana.wait_for_timeout(200); ana.locator(".fecha").click(); abre(ana, "Carta")
        x, y = s["rota"]["fim"]; ana.locator(".mapa button").nth(y * 8 + x).click(); foto(ana, "52-mapa"); forte(ana); ana.wait_for_selector("h1:has-text('Lanterna')")
        s = segredo("Gaivotas")["estado"]; foto(ana, "60-lanterna"); ana.locator(".passos li", has_text="persianas").locator("button").click(); ana.wait_for_selector(".passos ol"); confere("dica pedida", True)
        abre(ana, "Persianas"); foto(ana, "61-persianas"); ana.evaluate("0")
        r = subprocess.run(["node", "-e", f"console.log(JSON.stringify(require('{R}/jogo/sorteio').resolvePersianas({s['m']})))"], capture_output=True, text=True)
        for i in json.loads(r.stdout): ana.locator(".pers button").nth(i).click(); ana.wait_for_timeout(100)
        ana.locator(".fecha").click(); abre(ana, "Lente"); foto(ana, "62-espelhos"); abre(bia, "Lente") if bia.get_by_role("button", name="Sala").click() is None else 0; bia.wait_for_timeout(200); foto(bia, "63-espelhos-celular")
        for k, v in s["esp"]["certo"].items():
            if v != s["esp"]["atual"][k]: ana.locator(f'.esp[data-k="{k}"]').click(); ana.wait_for_timeout(120)
        foto(ana, "64-luz"); ana.locator(".fecha").click(); abre(ana, "Trilho"); m = list(s["med"])
        for i, c in enumerate(s["ordem"]):
            j = m.index(c)
            if i != j: ana.locator(".trilho button").nth(i).click(); ana.locator(".trilho button").nth(j).click(); m[i], m[j] = m[j], m[i]; ana.wait_for_timeout(150)
        foto(ana, "65-medalhoes"); forte(ana); ana.wait_for_timeout(200); ana.locator(".fecha").click()
        caio.get_by_role("tab", name="Todos").click(); caio.wait_for_timeout(200); foto(caio, "66-rival"); ana.reload(); ana.wait_for_selector("h1:has-text('Lanterna')"); confere("recarregar a página volta ao mesmo ponto", True)
        abre(ana, "Chave"); forte(ana); ana.wait_for_selector("text=Vocês saíram primeiro!"); ana.wait_for_timeout(300); foto(ana, "70-fim"); confere("caio vê a fuga da rival", "escapou" in caio.locator(".falas").inner_text())
        srv.terminate(); srv.wait(); srv = subprocess.Popen(["node", R + "/servidor.js"], env=dict(os.environ, DADOS=D, PORTA="18200")); caio.wait_for_timeout(4500); abre(caio, "Boias"); caio.wait_for_selector(".folha svg"); confere("o servidor reinicia e a partida continua", caio.locator("h1").inner_text() == "Porão dos botes")
        z = pg(); z.goto(U); z.wait_for_selector(".recordes"); confere("ranking gravado", "Gaivotas" in z.locator(".recordes").inner_text()); confere("nível no ranking", ["Fácil", "Normal", "Difícil"][int(os.environ.get("NIVEL", "1"))] in z.locator(".recordes tbody").inner_text()); confere("versão na tela", "Versão 1." in z.locator(".versao").inner_text()); foto(z, "71-ranking")
        sobra = [e for e in erros if "ERR_" not in e and "Failed to load" not in e]; print("   sobras:", sobras); confere("tudo cabe numa tela de 1366×650", not sobras, sobras); confere("nenhum erro no navegador", not sobra, sobra)
        for q, n in ((ana, "ana"), (bia, "bia")): confere(f"sem rolagem lateral ({n})", q.evaluate("document.documentElement.scrollWidth <= innerWidth"))
finally: srv.terminate()
print(f"\n{ok} ok")
