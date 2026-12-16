/** Os veículos da página, vistos de cima, apontados para cima. O CSS mostra só o escolhido. */
export function Veiculo({ farol = false, className = "" }: { farol?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 48 100" width="48" height="100" aria-hidden className={`veiculo ${className}`}>
      {farol && (
        <g className="farol">
          <defs>
            <linearGradient id="farol" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ffcf33" stopOpacity=".62" />
              <stop offset="1" stopColor="#ffcf33" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path className="so-carro" d="M11 9-8-118Q24-134 56-118L37 9Z" fill="url(#farol)" />
          <path className="so-moto" d="M21 9 4-104Q24-118 44-104L27 9Z" fill="url(#farol)" />
        </g>
      )}
      <g className="so-carro">
        <g fill="#6b6862">
          <rect x="4" y="17" width="6" height="16" rx="2.5" /><rect x="38" y="17" width="6" height="16" rx="2.5" />
          <rect x="4" y="69" width="6" height="16" rx="2.5" /><rect x="38" y="69" width="6" height="16" rx="2.5" />
          <path d="M8 35 2.5 37.5Q2 41 5 41L9 39.5ZM40 35l5.5 2.5Q46 41 43 41L39 39.5Z" />
        </g>
        <path d="M9 19C9.500 8 15 3 24 3S38.500 8 39 19L40.500 34V78C40.500 91 35 97 24 97S7.500 91 7.500 78V34Z" fill="#fdfcfa" />
        <path d="M14 9Q17 19 16 28M34 9Q31 19 32 28" fill="none" stroke="#b9b6ae" strokeWidth="1.2" />
        <g fill="#1d1c1a">
          <path d="M11.500 36Q24 26.500 36.500 36L33.500 47.500Q24 43 14.500 47.500Z" />
          <path d="M10 40 13 49.500V66.500L10 75ZM38 40 35 49.500V66.500L38 75Z" />
          <path d="M14.500 69Q24 72.500 33.500 69L36 80.500Q24 86 12 80.500Z" />
        </g>
        <path d="M10.500 14Q11.500 7.500 17 5.500L16 11.500ZM37.500 14Q36.500 7.500 31 5.500L32 11.500Z" fill="#ffcf33" />
        <path className="lanterna" d="M11 91Q13.500 95 18 96L17 92ZM37 91Q34.500 95 30 96L31 92Z" fill="#a13232" />
      </g>
      <g className="so-moto">
        <g fill="#6b6862">
          <rect x="21" y="6" width="6" height="24" rx="3" /><rect x="20.500" y="71" width="7" height="25" rx="3.500" />
          <path d="M8 31Q24 23 40 31L39 34.500Q24 28 9 34.500Z" />
        </g>
        <path d="M20 14Q24 7 28 14L29 34H19Z" fill="#fdfcfa" />
        <circle cx="24" cy="14" r="3.200" fill="#ffcf33" />
        <path d="M19 62H29L27.500 84Q24 88 20.500 84Z" fill="#fdfcfa" />
        <path d="M11 33Q9 45 15 52L17 64Q24 68 31 64L33 52Q39 45 37 33L33.500 34Q33 41 30 43H18Q15 41 14.500 34Z" fill="#b9b6ae" />
        <ellipse cx="24" cy="47" rx="9" ry="10.500" fill="#fdfcfa" />
        <path d="M16.500 42Q24 34 31.500 42Q24 39.500 16.500 42Z" fill="#1d1c1a" />
        <path className="lanterna" d="M21 85H27L26 88.500H22Z" fill="#a13232" />
      </g>
    </svg>
  );
}
