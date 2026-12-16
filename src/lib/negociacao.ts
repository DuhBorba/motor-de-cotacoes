import { z } from "zod";
import { ESTADOS, ZERO_KM, soDigitos } from "./formatos";

/** O mesmo formato vale no formulário (retorno rápido) e na action (a barreira). */
export const DadosDaNegociacao = z.object({
  cliente_nome: z.string().trim().min(2, "Informe o nome do cliente.").max(120),
  cliente_celular: z
    .string()
    .transform(soDigitos)
    .refine((d) => d.length === 10 || d.length === 11, "Informe o celular com DDD."),
  cliente_email: z
    .union([z.literal(""), z.email("Esse e-mail não parece certo.").max(254)])
    .transform((e) => e || null),
  placa: z
    .string()
    .transform((p) => p.toUpperCase().replace(/[^A-Z0-9]/g, "") || null)
    .refine(
      (p) => p === null || /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(p),
      "A placa tem 3 letras e 4 números, ou o formato Mercosul.",
    ),
  tipo: z.enum(["carro", "moto", "caminhao"], "Escolha o tipo do veículo."),
  marca: z.string().trim().min(1, "Escolha a marca.").max(80),
  modelo: z.string().trim().min(1, "Escolha o modelo.").max(160),
  ano_modelo: z
    .number("Informe o ano do modelo.")
    .int()
    .refine((a) => (a >= 1900 && a <= 2100) || a === ZERO_KM, "Esse ano não parece certo."),
  valor_fipe_centavos: z
    .number("Informe o valor FIPE.")
    .int()
    .min(1, "Informe o valor FIPE.")
    .max(100_000_000_00, "Esse valor passa do limite."),
  uf: z.string().refine((uf) => uf in ESTADOS, "Escolha o estado onde o veículo circula."),
});
export type DadosDaNegociacao = z.input<typeof DadosDaNegociacao>;
export type ErrosDaNegociacao = Partial<Record<keyof DadosDaNegociacao, string>>;

export function errosDoFormulario(erro: z.ZodError): ErrosDaNegociacao {
  const erros: ErrosDaNegociacao = {};
  for (const p of erro.issues) erros[p.path[0] as keyof DadosDaNegociacao] ??= p.message;
  return erros;
}

export const MOTIVOS_DE_PERDA = [
  "Achou caro",
  "Fechou com outra empresa",
  "Não respondeu mais",
  "Veículo fora da tabela",
  "Desistiu ou vendeu o veículo",
] as const;
