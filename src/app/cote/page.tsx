import type { Metadata } from "next";
import { enderecoDoApp } from "@/servidor/proposta";
import { Site } from "./site";

/** A única página que o Google pode mostrar. O resto do sistema segue o `robots` do layout. */
export const metadata: Metadata = {
  title: "Cote a proteção do seu veículo",
  description: "Veja na hora quanto custa proteger o seu carro ou a sua moto.",
  alternates: { canonical: `${enderecoDoApp()}/` },
  robots: { index: true, follow: false },
};

export default function Pagina() {
  return <Site codigo={null} />;
}
