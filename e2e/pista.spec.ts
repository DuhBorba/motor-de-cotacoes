import { expect, test, type Page } from "@playwright/test";

/** A página principal é animada e rápida ao mesmo tempo. Estes testes seguram as duas coisas. */
const scripts = (p: Page) => {
  const baixados: string[] = [];
  p.on("request", (r) => r.resourceType() === "script" && baixados.push(r.url()));
  return baixados;
};
const alturaDoVeiculo = (p: Page) => p.locator(".na-pista").evaluate((e) => e.getBoundingClientRect().top / innerHeight);
const abrirAndando = async (p: Page) => {
  await p.goto("/", { waitUntil: "networkidle" });
  await p.mouse.wheel(0, 100);
  await expect(p.locator("main")).toHaveAttribute("data-viva", "");
};
const rolarAte = (p: Page, titulo: string) =>
  p.getByRole("heading", { name: titulo, exact: true }).evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 200));

test("na abertura nada se mexe e a animação não é baixada", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  const baixados = scripts(page);
  await page.goto("/", { waitUntil: "networkidle" });
  const naAbertura = baixados.length;

  // Animação ou camada própria na abertura derrubou a nota de velocidade no celular de 99 para 72.
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await expect(page.locator(".na-pista")).toHaveCSS("will-change", "auto");
  await expect(page.locator(".asfalto-faixa")).toHaveAttribute("d", /^M.+C/);
  await expect(page.locator("main")).not.toHaveAttribute("data-viva");

  await page.mouse.wheel(0, 300);
  await expect(page.locator("main")).toHaveAttribute("data-viva", "");
  expect(baixados.length, "a animação deveria chegar só depois do primeiro movimento").toBeGreaterThan(naAbertura);
  expect(erros).toEqual([]);
});

test("o veículo acompanha a rolagem e não volta para a largada quando a página muda de altura", async ({ page }) => {
  await abrirAndando(page);
  await rolarAte(page, "Antes de cotar");
  await expect.poll(() => alturaDoVeiculo(page)).toBeCloseTo(0.52, 1);

  await page.getByText("O que é a participação?").click();
  await expect(page.getByText(/É a sua parte no custo/)).toBeVisible();
  await page.waitForTimeout(700); // a medição nova só roda depois que a pergunta termina de abrir
  expect(await alturaDoVeiculo(page)).toBeCloseTo(0.52, 1);
});

test("cada papel já está na tela quando o veículo chega", async ({ page }) => {
  await abrirAndando(page);
  for (const papel of await page.locator(".papelzinho").all()) {
    // Papel na parte de baixo da tela, com o veículo ainda no meio dela.
    await papel.evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - innerHeight * 0.8));
    await expect(papel).toHaveCSS("clip-path", "inset(-20px)");
    expect(await alturaDoVeiculo(page)).toBeLessThan(0.75);
  }
});

test("trocar para moto no meio da página troca quem está na pista", async ({ page }) => {
  await page.goto("/");
  await rolarAte(page, "Escolha o veículo");
  await page.getByRole("radiogroup", { name: "Veículo na pista" }).getByRole("radio", { name: "Moto" }).check();
  await expect(page.locator(".na-pista .so-moto").last()).toBeVisible();
  await expect(page.locator(".na-pista .so-carro").last()).toBeHidden();
});

test("com os efeitos do Windows desligados, o veículo desce a estrada do mesmo jeito", async ({ browser }) => {
  const p = await (await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1920, height: 950 } })).newPage();
  await abrirAndando(p);
  for (const titulo of ["Deixe o seu contato", "Veja o preço na hora", "Os planos", "Antes de cotar"]) {
    await rolarAte(p, titulo);
    await expect.poll(() => alturaDoVeiculo(p), titulo).toBeCloseTo(0.52, 1);
  }
  await expect(p.locator(".papelzinho").first()).toHaveCSS("transition-property", "clip-path");
});

test("na economia de dados a página vem pronta, sem baixar a animação", async ({ page: p }) => {
  await p.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));
  const baixados = scripts(p);
  await p.goto("/", { waitUntil: "networkidle" });
  const naAbertura = baixados.length;
  await p.mouse.wheel(0, 1200);
  await p.waitForTimeout(600);
  expect(baixados.length).toBe(naAbertura);
  await expect(p.locator("main")).not.toHaveAttribute("data-viva");
  for (const papel of await p.locator(".papelzinho").all()) await expect(papel).toHaveCSS("clip-path", "none");
  for (const recibo of await p.locator("[data-recibo]").all()) await expect(recibo).toHaveCSS("transform", "none");
});

test("pelo teclado, o botão do plano aparece inteiro antes de a impressão terminar", async ({ page }) => {
  await abrirAndando(page);
  const recibo = page.locator("[data-recibo]").first();
  await expect(recibo).not.toHaveCSS("transform", "none");
  await recibo.getByRole("link").focus();
  await expect(recibo).toHaveCSS("transform", "none");
});

test("só a página principal pode aparecer no buscador", async ({ request }) => {
  const robos = async (url: string) => /<meta name="robots" content="([^"]+)"/.exec(await (await request.get(url)).text())?.[1];
  expect(await robos("/")).toBe("index, nofollow");
  for (const url of ["/cote/0a1b2c3d", "/entrar", "/p/7b7a1f0e-0000-4000-8000-000000000000"]) {
    expect(await robos(url), url).toContain("noindex");
  }
});

test("em qualquer largura a estrada não cobre texto, nada sai cortado e as perguntas têm espaço", async ({ page }) => {
  const defeitos: string[] = [];
  for (const largura of [320, 360, 390, 600, 768, 1023, 1024, 1280, 1920, 2560]) {
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    defeitos.push(...(await page.evaluate(() => {
      const achados: string[] = [];
      const pista = document.querySelector<SVGPathElement>(".asfalto-base")!;
      const meia = parseFloat(getComputedStyle(pista).strokeWidth) / 2;
      const o = pista.ownerSVGElement!.getBoundingClientRect();
      const pontos = Array.from({ length: Math.ceil(pista.getTotalLength() / 6) }, (_, i) => pista.getPointAtLength(i * 6));
      for (const e of document.querySelectorAll(".mapa h2, .mapa h3, .mapa p")) {
        // Papel, recibo e cartão têm fundo e passam por cima da estrada de propósito.
        if (e.closest("#cotar, .papelzinho, .saida, .cartao")) continue;
        const faixa = document.createRange();
        faixa.selectNodeContents(e);
        const cobre = Array.from(faixa.getClientRects()).filter((r) => r.width > 0).some((r) => pontos.some((p) => {
          const [x, y] = [p.x + o.left, p.y + o.top];
          // A caixa da letra tem folga em cima e embaixo.
          return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top + 5 - y, 0, y - r.bottom + 5)) < meia;
        }));
        if (cobre) achados.push(`estrada sobre "${e.textContent}"`);
      }
      for (const e of document.querySelectorAll(".pilula > span, .botao")) {
        const pai = e.parentElement!;
        if (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().width > pai.getBoundingClientRect().width + 1) {
          achados.push(`cortado "${e.textContent}"`);
        }
      }
      const perguntas = document.querySelector(".mapa .cartao")!.getBoundingClientRect().width;
      if (perguntas < Math.min(innerWidth - 40, 560)) achados.push(`perguntas com ${Math.round(perguntas)}px`);
      if (document.documentElement.scrollWidth > innerWidth) achados.push("rola para o lado");
      return achados;
    })).map((d) => `${largura}: ${d}`));
  }
  expect(defeitos).toEqual([]);
});
