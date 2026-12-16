import type { Metadata, Viewport } from "next";
import { Inter, Space_Mono, Syne } from "next/font/google";
import { NOME_DA_MARCA } from "@/componentes/marca";
import "./globals.css";

// O build baixa as três e o próprio site as entrega: o navegador não fala com terceiro.
const texto = Inter({ subsets: ["latin"], variable: "--letra-texto" });
const titulo = Syne({ subsets: ["latin"], weight: "700", variable: "--letra-titulo" });
const numero = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--letra-numero" });

export const metadata: Metadata = {
  title: { default: NOME_DA_MARCA, template: `%s · ${NOME_DA_MARCA}` },
  description: "Cotação e proposta de proteção veicular.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#1d1c1a" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${texto.variable} ${titulo.variable} ${numero.variable}`}>
      <body>{children}</body>
    </html>
  );
}
