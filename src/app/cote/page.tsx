import type { Metadata } from "next";
import { Site } from "./site";

export const metadata: Metadata = {
  title: "Cote a proteção do seu veículo",
  description: "Veja na hora quanto custa proteger o seu carro ou a sua moto.",
};

export default function Pagina() {
  return <Site codigo={null} />;
}
