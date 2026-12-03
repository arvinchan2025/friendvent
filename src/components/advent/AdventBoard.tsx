import { AdventCalendar } from "@/components/advent/AdventCalendar";
import {
  PineGarland,
  RibbonBow,
} from "@/components/advent/Decorations";

export function AdventBoard() {
  return (
    <div className="advent-board" id="calendar-preview">
      <div className="advent-board__garland" aria-hidden="true">
        <PineGarland />
      </div>
      <div className="advent-board__bow" aria-hidden="true">
        <RibbonBow />
      </div>
      <div className="advent-board__frame">
        <div className="advent-board__inner">
          <AdventCalendar variant="board" />
        </div>
      </div>
      <p className="advent-board__caption">
        A little peek at the 24 days ahead.
      </p>
    </div>
  );
}
