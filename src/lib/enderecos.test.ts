import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PARTES_DO_SISTEMA, rumoDoVisitante } from "./enderecos";

describe("para onde vai quem não entrou", () => {
  it.each([
    ["/entrar", "seguir"], ["/cote", "seguir"], ["/cote/ana", "seguir"], ["/p/abc", "seguir"],
    ["/api/site/fipe", "seguir"], ["/", "site"],
    ["/negociacoes", "entrar"], ["/configuracao/usuarios", "entrar"], ["/cotacoes/1", "entrar"],
    ["/api/fipe", "recusar"], ["/api/qualquer", "recusar"],
    ["/nao-existe", "inexistente"], ["/cote/ana/outra", "inexistente"], ["/p", "inexistente"],
    ["/negociacoes-antigas", "inexistente"], ["/entrar/outra", "inexistente"],
  ])("%s: %s", (caminho, rumo) => expect(rumoDoVisitante(caminho)).toBe(rumo));

  it("toda tela do sistema manda para o login", () => {
    const pastas = readdirSync("src/app/(app)", { withFileTypes: true })
      .filter((p) => p.isDirectory()).map((p) => p.name);
    expect([...PARTES_DO_SISTEMA].sort()).toEqual(pastas.sort());
  });
});
