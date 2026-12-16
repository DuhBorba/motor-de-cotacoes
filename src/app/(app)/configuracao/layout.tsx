import type { Metadata } from "next";
import { exigirAdmin } from "@/servidor/sessao";

export const metadata: Metadata = { title: "Configuração" };

/** Barreira da área toda. Cada action confere de novo, e o banco confere pela RLS. */
export default async function LayoutDaConfiguracao({ children }: LayoutProps<"/configuracao">) {
  await exigirAdmin();
  return children;
}
