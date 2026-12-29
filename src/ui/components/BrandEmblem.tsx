interface BrandEmblemProps {
  size?: number;
}

export function BrandEmblem({ size = 30 }: BrandEmblemProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path
        d="M23.5 6.8A12.2 12.2 0 1 0 29.2 21.8a9.8 9.8 0 1 1-5.7-15Z"
        stroke="var(--primary)"
        stroke-width="2.1"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M20.5 10.2a8.2 8.2 0 0 1 6.7 7.1"
        stroke="var(--gold)"
        stroke-width="2.1"
        stroke-linecap="round"
      />
      <circle cx="27.2" cy="11.2" r="1.4" fill="var(--gold)" />
    </svg>
  );
}
