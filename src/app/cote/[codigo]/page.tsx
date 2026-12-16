import { redirect } from "next/navigation";
import { CodigoDoLink } from "@/servidor/site";
import { metadata } from "../page";
import { Site } from "../site";

export { metadata };

/** Link pessoal de um vendedor. Código desconhecido abre a página comum, sem erro. */
export default async function Pagina({ params }: PageProps<"/cote/[codigo]">) {
  const { codigo } = await params;
  if (!CodigoDoLink.test(codigo)) redirect("/cote");
  return <Site codigo={codigo} />;
}
