import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CodigoDoLink } from "@/servidor/site";
import { metadata as principal } from "../page";
import { Site } from "../site";

// O link pessoal circula por mensagem. No buscador, só a página principal.
export const metadata: Metadata = {
  title: principal.title, description: principal.description, robots: { index: false, follow: false },
};

/** Link pessoal de um vendedor. Código desconhecido abre a página comum, sem erro. */
export default async function Pagina({ params }: PageProps<"/cote/[codigo]">) {
  const { codigo } = await params;
  if (!CodigoDoLink.test(codigo)) redirect("/cote");
  return <Site codigo={codigo} />;
}
