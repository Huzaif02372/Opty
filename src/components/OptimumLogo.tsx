interface OptimumLogoProps {
  className?: string;
}

export function OptimumLogo({ className = 'h-6 w-10' }: OptimumLogoProps) {
  return (
    <svg
      viewBox="0 0 120 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M60 20C72 6 98 6 106 24C112 38 102 56 84 56C72 56 66 49 60 44C54 49 48 56 36 56C18 56 8 38 14 24C22 6 48 6 60 20Z"
        stroke="currentColor"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
