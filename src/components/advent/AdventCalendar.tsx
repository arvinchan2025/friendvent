import {
  FestiveIcon,
  type FestiveIconName,
} from "@/components/advent/FestiveIcon";

export type AdventTone = "red" | "green" | "cream" | "gold";
export type AdventDayState = "default" | "open" | "today";

export type AdventDayData = {
  day: number;
  icon: FestiveIconName;
  tone: AdventTone;
  state?: AdventDayState;
  locked?: boolean;
};

export const DEMO_ADVENT_DAYS: AdventDayData[] = [
  { day: 1, icon: "tree", tone: "cream", state: "today" },
  { day: 2, icon: "bow", tone: "red", state: "open" },
  { day: 3, icon: "snowflake", tone: "cream" },
  { day: 4, icon: "candy", tone: "red" },
  { day: 5, icon: "gift", tone: "green" },
  { day: 6, icon: "holly", tone: "cream" },
  { day: 7, icon: "star", tone: "gold" },
  { day: 8, icon: "stocking", tone: "cream" },
  { day: 9, icon: "snowman", tone: "cream" },
  { day: 10, icon: "cocoa", tone: "red" },
  { day: 11, icon: "wreath", tone: "cream" },
  { day: 12, icon: "gift", tone: "red" },
  { day: 13, icon: "star", tone: "green" },
  { day: 14, icon: "candy", tone: "cream" },
  { day: 15, icon: "tree", tone: "green" },
  { day: 16, icon: "reindeer", tone: "cream" },
  { day: 17, icon: "gift", tone: "cream" },
  { day: 18, icon: "snowflake", tone: "green" },
  { day: 19, icon: "holly", tone: "cream" },
  { day: 20, icon: "bell", tone: "red" },
  { day: 21, icon: "stocking", tone: "green" },
  { day: 22, icon: "tree", tone: "cream" },
  { day: 23, icon: "star", tone: "red" },
  { day: 24, icon: "heart", tone: "cream" },
];

function AdventDayCard({
  day,
  variant,
  onSelect,
}: {
  day: AdventDayData;
  variant: "board" | "mini";
  onSelect?: (day: number) => void;
}) {
  const className = [
    "advent-day",
    `advent-day--${day.tone}`,
    `advent-day--${variant}`,
    day.state ? `advent-day--${day.state}` : "",
    day.locked ? "advent-day--locked" : "",
    onSelect ? "advent-day--interactive" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      <span className="advent-day__spark" aria-hidden="true" />
      <span className="advent-day__icon">
        <FestiveIcon name={day.icon} />
      </span>
      <span className="advent-day__number">{day.day}</span>
      <span className="advent-day__dot" aria-hidden="true" />
    </>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        className={className}
        onClick={() => onSelect(day.day)}
        aria-label={`Open day ${day.day}`}
      >
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}

export function AdventCalendar({
  days = DEMO_ADVENT_DAYS,
  variant = "board",
  onDaySelect,
  className = "",
}: {
  days?: AdventDayData[];
  variant?: "board" | "mini";
  onDaySelect?: (day: number) => void;
  className?: string;
}) {
  return (
    <div
      className={`advent-calendar advent-calendar--${variant} ${className}`.trim()}
      role="list"
      aria-label="24-day Friendvent calendar"
    >
      {days.map((day) => (
        <div key={day.day} role="listitem">
          <AdventDayCard
            day={day}
            variant={variant}
            onSelect={onDaySelect}
          />
        </div>
      ))}
    </div>
  );
}
