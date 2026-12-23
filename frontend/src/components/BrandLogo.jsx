// Identidade original do EvoluGym: monograma ascendente e wordmark próprio.
/** Símbolo compacto usado no carregamento e nos cabeçalhos existentes. */
export function BrandMark({ height = 24, color = '#a3e635', className, style }) {
  return <svg className={className} viewBox="0 0 32 32" width={height} height={height}
    fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"
    aria-hidden="true" focusable="false" style={{ flex: 'none', ...style }}>
    <path d="M6 8h14M6 8v16h13M6 16h10M20 17l6-6v13"/>
  </svg>
}

/** Nome completo; mantém o contrato dos componentes usados pela aplicação original. */
export default function BrandLogo({ size = 34, as: Tag = 'span', className = '', style }) {
  return <Tag className={('brand-lockup ' + className).trim()} dir="ltr" style={{ fontSize: size, ...style }}>
    <BrandMark height={size} style={{ verticalAlign: '-.16em', marginInlineEnd: '.15em' }} />
    <span className="brand-lockup-open">Evolu</span><span className="brand-lockup-gym">Gym</span>
  </Tag>
}
