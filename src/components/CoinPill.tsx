import stitchUrl from '../assets/stitch.png'

/** Stitch currency icon. The PNG is used as a mask so CSS colours it (slime). */
export function StitchIcon() {
  const mask = `url(${stitchUrl})`
  return <span className="stitch-icon" aria-hidden="true" style={{ WebkitMaskImage: mask, maskImage: mask }} />
}

export function StitchPill({ amount }: { amount: number }) {
  return (
    <span className="stitch-pill">
      <StitchIcon />
      <span>{amount} stitches</span>
    </span>
  )
}
