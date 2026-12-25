/** Bildmarke: zwei Menschen als Puzzlestücke. Die linke Figur übernimmt die Textfarbe (Navy auf Hell, Weiß auf Navy). */
export default function LogoMark({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="-48 -53 100 101" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="-23" cy="-37" r="14" fill="currentColor"/>
      <circle cx="27" cy="-37" r="14" fill="var(--color-highlight)"/>
      <path d="M-23 -17L-4 -17Q0 -17 0 -13L0 3Q0 7 5.25 7A12 12 0 1 1 5.25 21Q0 21 0 25L0 42Q0 46 -4 46L-36 46Q-46 46 -46 36L-46 6Q-46 -17 -23 -17Z" fill="currentColor"/>
      <path d="M8 -17L27 -17Q50 -17 50 6L50 36Q50 46 40 46L8 46Q4 46 4 42L4 29Q4 25 5 25A16 16 0 1 0 5 3Q4 3 4 -1L4 -13Q4 -17 8 -17Z" fill="var(--color-highlight)"/>
    </svg>
  )
}
