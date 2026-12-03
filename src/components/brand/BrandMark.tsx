export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="24" cy="42.5" rx="15" ry="3.2" fill="rgba(30, 59, 44, 0.14)" />
      <rect x="7" y="17" width="34" height="23" rx="3" fill="#c89a4b" />
      <rect x="5" y="12" width="38" height="9" rx="2.5" fill="#d9b56d" />
      <rect x="21.5" y="12" width="5" height="28" fill="#8f2d31" />
      <rect x="10" y="22" width="28" height="4" fill="#a83a36" opacity="0.9" />
      <path
        d="M24 13c-5.8-7-14-5-13.3 1.1.5 4 6.3 4.5 13.3-1.1Z"
        fill="#9b3034"
      />
      <path
        d="M24 13c5.8-7 14-5 13.3 1.1-.5 4-6.3 4.5-13.3-1.1Z"
        fill="#a83a36"
      />
      <ellipse cx="24" cy="13.5" rx="3.2" ry="2.6" fill="#7f272b" />
      <path
        d="M12 17.5h24"
        stroke="rgba(255, 250, 240, 0.45)"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  );
}
