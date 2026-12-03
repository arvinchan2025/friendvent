export type FestiveIconName =
  | "tree"
  | "bow"
  | "snowflake"
  | "candy"
  | "gift"
  | "holly"
  | "star"
  | "stocking"
  | "snowman"
  | "cocoa"
  | "wreath"
  | "bell"
  | "reindeer"
  | "heart";

export function FestiveIcon({
  name,
  className = "",
}: {
  name: FestiveIconName;
  className?: string;
}) {
  const common = {
    viewBox: "0 0 64 64",
    className,
    "aria-hidden": true as const,
    focusable: "false" as const,
  };

  switch (name) {
    case "tree":
      return (
        <svg {...common}>
          <path
            d="M32 7 43 24H38l13 18H13l13-18h-5L32 7Z"
            fill="currentColor"
          />
          <rect x="29" y="40" width="6" height="11" rx="1.5" fill="var(--icon-accent)" />
          <path
            d="M32 4.5 33.7 8.2 37.5 10l-3.8 1.8L32 15.5l-1.7-3.7L26.5 10l3.8-1.8L32 4.5Z"
            fill="var(--icon-accent)"
          />
        </svg>
      );
    case "bow":
      return (
        <svg {...common}>
          <path
            d="M31 31C21 17 7 19 7 30c0 10 12 13 24 6Z"
            fill="currentColor"
          />
          <path
            d="M33 31c10-14 24-12 24-1 0 10-12 13-24 6Z"
            fill="currentColor"
          />
          <path
            d="M27 36c-3 8-7 14-13 18 7 1 12-4 16-12l2-6Z"
            fill="var(--icon-accent)"
          />
          <path
            d="M37 36c3 8 7 14 13 18-7 1-12-4-16-12l-2-6Z"
            fill="var(--icon-accent)"
          />
          <rect x="27" y="27" width="10" height="11" rx="3" fill="var(--icon-accent)" />
        </svg>
      );
    case "snowflake":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
          <path d="M32 7v50M10 19l44 26M54 19 10 45" />
          <path d="m25 12 7 7 7-7M25 52l7-7 7 7M12 27l9 1-1 9M52 27l-9 1 1 9M12 37l9-1-1-9M52 37l-9-1 1-9" />
          <circle cx="32" cy="32" r="3.2" fill="var(--icon-accent)" stroke="none" />
        </svg>
      );
    case "candy":
      return (
        <svg {...common}>
          <path
            d="M43 11c10 0 15 8 12 16-3 9-13 14-23 21l-9 6c-5 4-13 1-13-5 0-4 3-7 7-10l23-15c3-2 5-4 5-7 0-2-1-3-3-3Z"
            fill="currentColor"
          />
          <path
            d="m42 20 4 3M35 25l4 3M28 30l4 3M21 35l4 3M14 40l4 3"
            fill="none"
            stroke="var(--icon-accent)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "gift":
      return (
        <svg {...common}>
          <rect x="13" y="26" width="38" height="28" rx="3" fill="currentColor" />
          <rect x="9" y="17" width="46" height="11" rx="2.5" fill="var(--icon-accent)" />
          <rect x="28.5" y="17" width="7" height="37" fill="var(--icon-accent)" opacity="0.9" />
          <path
            d="M32 17c-5-8-14-7-14-1 0 3 4 5 14 1Zm0 0c5-8 14-7 14-1 0 3-4 5-14 1Z"
            fill="var(--icon-accent)"
          />
          <path d="M16 33h10M38 33h10" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" />
        </svg>
      );
    case "holly":
      return (
        <svg {...common}>
          <path d="M31 33C19 18 6 22 8 34c2 11 15 10 23-1Z" fill="currentColor" />
          <path d="M33 33c12-15 25-11 23 1-2 11-15 10-23-1Z" fill="currentColor" />
          <path d="M32 34c-2 10-6 17-13 23 9 0 13-7 15-17Z" fill="currentColor" opacity="0.85" />
          <circle cx="24" cy="38" r="3.5" fill="var(--icon-accent)" />
          <circle cx="40" cy="38" r="3.5" fill="var(--icon-accent)" />
          <circle cx="32" cy="42" r="3" fill="var(--icon-accent)" />
        </svg>
      );
    case "star":
      return (
        <svg {...common}>
          <path
            d="m32 5 8.2 17.4 19 2.3-14.1 12.9 3.7 18.8L32 47.5 15.2 56.4l3.7-18.8L4.8 24.7l19-2.3L32 5Z"
            fill="currentColor"
          />
          <path
            d="m32 18 3.6 7.8 8.5 1-6.3 5.8 1.6 8.4-7.4-4.3-7.4 4.3 1.6-8.4-6.3-5.8 8.5-1L32 18Z"
            fill="var(--icon-accent)"
            opacity="0.5"
          />
        </svg>
      );
    case "stocking":
      return (
        <svg {...common}>
          <path
            d="M24 19h16v18c0 4-2 7-5 9l-9 6c-4 3-9 1-10-3-1-4 2-7 6-9l2-1V19Z"
            fill="currentColor"
          />
          <rect x="20" y="10" width="24" height="9" rx="3" fill="var(--icon-accent)" />
          <path
            d="M24 10v9M40 10v9"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.4"
          />
          <path
            d="M22 39c5 0 9 3 11 7"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      );
    case "snowman":
      return (
        <svg {...common}>
          <circle cx="32" cy="27" r="11" fill="currentColor" />
          <circle cx="32" cy="46" r="15" fill="currentColor" />
          <path d="M22 26c3-2 6-3 10-3s7 1 10 3" stroke="var(--icon-accent)" strokeWidth="3" fill="none" strokeLinecap="round" />
          <rect x="20" y="9" width="24" height="7" rx="2" fill="var(--icon-accent)" />
          <rect x="26" y="4" width="12" height="8" rx="2" fill="var(--icon-accent)" />
          <circle cx="27.5" cy="25" r="1.4" fill="var(--icon-accent)" />
          <circle cx="36.5" cy="25" r="1.4" fill="var(--icon-accent)" />
          <path d="m32 29 4 2-4 2Z" fill="#b24a35" />
          <path d="M27 37h10M32 35v5" stroke="var(--icon-accent)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "cocoa":
      return (
        <svg {...common}>
          <path
            d="M12 23h34v22c0 5-4 9-9 9H21c-5 0-9-4-9-9V23Z"
            fill="currentColor"
          />
          <path
            d="M46 28h4c5 0 8 4 8 9s-3 9-8 9h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path d="M18 28h22" stroke="var(--icon-accent)" strokeWidth="3" />
          <path
            d="M24 14c-3 4 3 6 0 10M33 12c-3 4 3 6 0 10M42 15c-3 4 3 6 0 10"
            fill="none"
            stroke="var(--icon-accent)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      );
    case "wreath":
      return (
        <svg {...common}>
          <circle cx="32" cy="34" r="20" fill="none" stroke="currentColor" strokeWidth="7" />
          <path
            d="M18 22c-5 5-8 10-8 15M26 15c-5 3-8 7-9 11M38 15c5 3 8 7 9 11M46 22c5 5 8 10 8 15M17 44c3 5 7 8 12 9M47 44c-3 5-7 8-12 9M32 51v6"
            fill="none"
            stroke="var(--icon-accent)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="23" cy="38" r="2.5" fill="var(--icon-accent)" />
          <circle cx="41" cy="38" r="2.5" fill="var(--icon-accent)" />
          <path d="M27 51c2-5 8-5 10 0-4 2-7 2-10 0Z" fill="currentColor" />
        </svg>
      );
    case "bell":
      return (
        <svg {...common}>
          <path
            d="M32 8c-3 0-5 2-5 5v2c-8 3-13 10-13 20v6l-5 6h46l-5-6v-6c0-10-5-17-13-20v-2c0-3-2-5-5-5Z"
            fill="currentColor"
          />
          <path d="M27 51c1 4 3 6 5 6s4-2 5-6" fill="var(--icon-accent)" />
          <path d="M27 21c-5 3-8 8-8 15" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "reindeer":
      return (
        <svg {...common}>
          <path
            d="M22 26c-2-8-7-12-12-13M25 22c-4-6-9-8-14-7M42 26c2-8 7-12 12-13M39 22c4-6 9-8 14-7"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M32 19c-9 0-16 7-16 17 0 11 7 20 16 20s16-9 16-20c0-10-7-17-16-17Z"
            fill="currentColor"
          />
          <ellipse cx="32" cy="45" rx="9" ry="7" fill="var(--icon-accent)" />
          <circle cx="26" cy="32" r="2" fill="#1f2d27" />
          <circle cx="38" cy="32" r="2" fill="#1f2d27" />
          <circle cx="32" cy="41" r="2.6" fill="#7f272b" />
          <path d="M28 20c-3-6-3-11 1-14M36 20c3-6 3-11-1-14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case "heart":
      return (
        <svg {...common}>
          <path
            d="M32 54S8 40 8 24c0-9 7-15 15-15 5 0 9 3 11 7 2-4 6-7 11-7 8 0 15 6 15 15 0 16-28 30-28 30Z"
            fill="currentColor"
          />
          <path
            d="M19 19c3-3 7-2 9 1"
            fill="none"
            stroke="var(--icon-accent)"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>
      );
  }
}
