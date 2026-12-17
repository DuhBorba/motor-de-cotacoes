import { Cabecalho } from "@/componentes/basicos";
import { celular } from "@/lib/formatos";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";
import { EditarUsuario, NovaSenha, NovoUsuario } from "./editar";

export default async function Pagina() {
  const admin = await exigirAdmin();
  const banco = await bancoDaSessao();
  const [pessoas, bases] = await Promise.all([
    banco.from("perfis").select("id, nome, email, whatsapp, papel, ativo, base_id, bases(nome)")
      .order("ativo", { ascending: false }).order("nome"),
    banco.from("bases").select("id, nome").order("nome"),
  ]);
  if (pessoas.error || bases.error) throw new Error("Não deu para ler os usuários.");
  return (
    <>
      <Cabecalho titulo="Usuários" sub="Administrador configura e vê tudo. Quem é de vendas cota e vê só as próprias negociações.">
        <NovoUsuario bases={bases.data} />
      </Cabecalho>
      <section className="cartao">
        <table className="tabela tabela--fichas">
          <thead><tr><th>Pessoa</th><th>Perfil</th><th>Base</th><th>WhatsApp</th><th>Situação</th><th /></tr></thead>
          <tbody>
            {pessoas.data.map((p) => (
              <tr key={p.id}>
                <td className="inteira">
                  <span className="digitado font-medium">{p.nome}{p.id === admin.id && " (você)"}</span>
                  <span className="block break-all text-[13px] text-fraco">{p.email}</span>
                </td>
                <td data-rotulo="Perfil">{p.papel === "admin" ? "Administrador" : "Vendas"}</td>
                <td data-rotulo="Base">{p.bases?.nome}</td>
                <td data-rotulo="WhatsApp">{p.whatsapp ? <span className="numeros xl:whitespace-nowrap">{celular(p.whatsapp)}</span> : "Sem número"}</td>
                <td data-rotulo="Situação">
                  <span className={`etiqueta ${p.ativo ? "etiqueta--certo" : ""}`}>{p.ativo ? "Ativo" : "Desativado"}</span>
                </td>
                <td className="numero inteira">
                  <span className="inline-flex flex-wrap gap-2 sm:justify-end xl:flex-nowrap">
                    <EditarUsuario
                      bases={bases.data} proprio={p.id === admin.id}
                      pessoa={{
                        id: p.id, nome: p.nome, whatsapp: p.whatsapp ?? "", ativo: p.ativo,
                        base_id: p.base_id, papel: p.papel === "admin" ? "admin" : "vendedor",
                      }}
                    />
                    {p.id !== admin.id && <NovaSenha id={p.id} nome={p.nome} />}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
