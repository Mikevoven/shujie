export default function BrandMark({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="currentColor" opacity="0.14" />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="10.25" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
      <path d="M8 27.5L16.2 18.6L21.7 23.1L31.5 11.8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26.8 11.8H31.5V16.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16.2" cy="18.6" r="2" fill="currentColor" />
    </svg>
  )
}
