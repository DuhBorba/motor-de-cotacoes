import { Menu } from "@/componentes/menu";
import { exigirPessoa } from "@/servidor/sessao";
import { sair } from "../entrar/acoes";

export default async function LayoutDoSistema({ children }: LayoutProps<"/">) {
  const pessoa = await exigirPessoa();
  return (
    <div className="min-h-dvh lg:flex">
      <Menu
        sair={sair}
        pessoa={{ nome: pessoa.nome, papel: pessoa.papel, base: pessoa.base.nome }}
      />
      <main className="grow px-4 pb-16 pt-5 sm:px-6 lg:px-8 lg:pt-7">
        <div className="mx-auto max-w-[1240px]">{children}</div>
      </main>
    </div>
  );
}
