/** Via: a rua e também a via do documento. O "i" do logo é a linha do meio da pista. */
export const NOME_DA_MARCA = "Via";

export function Marca({ altura = 34, clara = false }: { altura?: number; clara?: boolean }) {
  return (
    <svg
      height={altura} viewBox="0 -85 225 87" role="img" aria-label={NOME_DA_MARCA}
      className={clara ? "text-white" : "text-tinta"}
    >
      <path
        fill="currentColor"
        d="M51-9 39.6-9.2 64.8-49H91.3L56.4 0H33.8L.5-49H26.9ZM163.6 1.4Q152.8 1.4 144.4-1.65 136-4.7 131.15-10.5 126.3-16.3 126.3-24.5 126.3-33.1 131.15-38.9 136-44.7 144.4-47.6 152.8-50.5 163.6-50.5 175.6-50.5 184.35-47.25 193.1-44 197.85-38.15 202.6-32.3 202.6-24.5 202.6-18.7 199.9-13.95 197.2-9.2 192.1-5.75 187-2.3 179.8-.45 172.6 1.4 163.6 1.4ZM172.6-13.8Q180.2-13.8 186.55-14.75 192.9-15.7 196.75-18 200.6-20.3 200.6-24.5 200.6-28.8 196.75-31.1 192.9-33.4 186.55-34.3 180.2-35.2 172.6-35.2 162.4-35.2 156.8-32.55 151.2-29.9 151.2-24.5 151.2-21 153.7-18.6 156.2-16.2 161-15 165.8-13.8 172.6-13.8ZM200.6-49H224.6V0H202Q202 0 201.65-2.3 201.3-4.6 200.95-8.9 200.6-13.2 200.6-19Z"
      />
      <path
        fill={clara ? "var(--color-faixa)" : "currentColor"}
        d="M101.5-84H114.1L114.86-68.74H100.74ZM100.3-60.09H115.3L116.33-39.49H99.27ZM98.69-27.81H116.91L118.3 0H97.3Z"
      />
    </svg>
  );
}

/** Topo escuro das páginas fora do sistema: a entrada, a proposta e os erros. */
export function Topo() {
  return (
    <div className="nao-imprime flex justify-center bg-tinta px-4 pb-14 pt-8">
      <Marca altura={58} clara />
    </div>
  );
}
