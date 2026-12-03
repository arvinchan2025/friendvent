import {
  PineSpray,
  Sparkle,
} from "@/components/advent/Decorations";

function GiftStack() {
  return (
    <div className="gift-stack">
      <div className="gift gift--green">
        <span className="gift__ribbon gift__ribbon--vertical" />
        <span className="gift__ribbon gift__ribbon--horizontal" />
        <span className="gift__bow" />
      </div>
      <div className="gift gift--red">
        <span className="gift__ribbon gift__ribbon--vertical" />
        <span className="gift__ribbon gift__ribbon--horizontal" />
        <span className="gift__bow" />
      </div>
    </div>
  );
}

function LetterScene() {
  return (
    <div className="letter-scene">
      <div className="letter-note">
        <p>To my dearest friend,</p>
        <p className="letter-note__signature">Merry Christmas! ♡</p>
      </div>
      <div className="envelope">
        <span className="envelope__back" />
        <span className="envelope__letter" />
        <span className="envelope__front" />
        <span className="envelope__seal">♥</span>
      </div>
    </div>
  );
}

function PolaroidPhoto({ variant = "one" }: { variant?: "one" | "two" }) {
  return (
    <div className={`polaroid polaroid--${variant}`}>
      <div className="polaroid__frame">
        <svg viewBox="0 0 120 88" className="polaroid__photo" aria-hidden="true">
          <rect width="120" height="88" fill="#e8d3ae" />
          <rect width="120" height="58" fill="#d8b17a" />
          <circle cx="89" cy="24" r="11" fill="#f3dfb0" />
          <path d="M0 55h120v33H0z" fill="#77918a" />
          <path d="M0 66c20-8 35 4 52-2s30-2 44 4 24 2 24 2v18H0Z" fill="#d8bd91" />
          <g fill="#2f3d36">
            <circle cx="33" cy="61" r="4" />
            <path d="M29 65c5-2 9-2 13 0l6 16H23Z" />
            <circle cx="51" cy="60" r="4" />
            <path d="M47 64c5-2 9-2 13 0l6 17H41Z" />
            <circle cx="69" cy="61" r="4" />
            <path d="M65 65c5-2 9-2 13 0l6 16H59Z" />
            <circle cx="86" cy="62" r="3.5" />
            <path d="M83 66c4-2 8-2 11 0l5 15H78Z" />
          </g>
        </svg>
      </div>
      <span className="polaroid__caption">
        {variant === "one" ? "us, always" : "december 2025"}
      </span>
    </div>
  );
}

function PolaroidStack() {
  return (
    <div className="polaroid-stack">
      <PolaroidPhoto variant="one" />
      <PolaroidPhoto variant="two" />
    </div>
  );
}

function RibbonSwoosh() {
  return (
    <svg
      className="ribbon-swoosh"
      viewBox="0 0 1200 130"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M-30 76c226-62 402 52 628 18 148-22 251-58 338-42 88 16 194 32 294 6"
        fill="none"
        stroke="#9e2f2f"
        strokeWidth="22"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path
        d="M-30 70c226-62 402 52 628 18 148-22 251-58 338-42 88 16 194 32 294 6"
        fill="none"
        stroke="#b64a42"
        strokeWidth="7"
        strokeLinecap="round"
        opacity="0.6"
      />
    </svg>
  );
}

export function HeroDecor() {
  return (
    <div className="hero-decor" aria-hidden="true">
      <PineSpray className="hero-decor__pine hero-decor__pine--left" />
      <PineSpray className="hero-decor__pine hero-decor__pine--right" />
      <Sparkle className="hero-decor__sparkle hero-decor__sparkle--one" />
      <Sparkle className="hero-decor__sparkle hero-decor__sparkle--two" />
      <Sparkle className="hero-decor__sparkle hero-decor__sparkle--three" />
      <GiftStack />
      <LetterScene />
      <PolaroidStack />
      <RibbonSwoosh />
    </div>
  );
}
