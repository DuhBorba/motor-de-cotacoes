/** Datas do motor são texto `AAAA-MM-DD`, sem hora nem fuso. */

const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function ehDataValida(data: unknown): data is string {
  if (typeof data !== "string") return false;
  const partes = FORMATO.exec(data);
  if (!partes) return false;
  const [, ano, mes, dia] = partes.map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    d.getUTCFullYear() === ano &&
    d.getUTCMonth() === mes - 1 &&
    d.getUTCDate() === dia
  );
}

export function somarDias(data: string, dias: number): string {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
