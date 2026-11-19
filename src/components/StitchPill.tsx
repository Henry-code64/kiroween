/** 7x7 pixel "x" stitch, drawn with whole-pixel rects. Colour comes from CSS (slime). */
export function StitchIcon() {
  return (
    <svg className="stitch-icon" viewBox="0 0 7 7" aria-hidden="true" fill="currentColor">
      {Array.from({ length: 7 }, (_, i) => (
        <g key={i}>
          <rect x={i} y={i} width={1} height={1} />
          <rect x={6 - i} y={i} width={1} height={1} />
        </g>
      ))}
    </svg>
  )
}

export function StitchPill({ amount }: { amount: number }) {
  return (
    <span className="stitch-pill">
      <StitchIcon />
      <span>{amount} stitches</span>
    </span>
  )
}
