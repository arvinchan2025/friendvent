export type CalendarSummary = {
  publicId: string;
  title: string;
  description?: string;
  ownerDisplayName?: string;
  timezone: string;
  startDate: string;
  dayCount: number;
  status?: "active" | "archived";
  today?: string;
};

export type PublicDay = {
  dayNumber: number;
  unlockDate: string;
  unlocked: boolean;
  message: { body: string; authorName: string } | null;
};

export type PublicCalendarResponse = {
  calendar: CalendarSummary;
  days: PublicDay[];
};

export type OwnerDay = {
  dayNumber: number;
  unlockDate: string;
  claimed: boolean;
  message: {
    id: string;
    body: string;
    authorName: string;
    isOwner: boolean;
    updatedAt: string;
  } | null;
};

export type OwnerCalendarResponse = {
  calendar: CalendarSummary & { status: "active" | "archived"; today: string };
  days: OwnerDay[];
  contributors: Array<{
    displayName: string;
    status: "active" | "revoked";
    createdAt: string;
    messageCount: number;
  }>;
  links: { public: string };
};

export type ContributorDay = {
  dayNumber: number;
  unlockDate: string;
  claimed: boolean;
  canClaim: boolean;
  mine: boolean;
  message: {
    id: string;
    body: string;
    updatedAt: string;
    editable: boolean;
  } | null;
};

export type ContributorDashboardResponse = {
  calendar: CalendarSummary & { today: string };
  contributor: { displayName: string };
  days: ContributorDay[];
};

export type CreateCalendarResponse = {
  ok: true;
  calendar: {
    publicId: string;
    title: string;
    timezone: string;
    startDate: string;
    dayCount: number;
  };
  links: { public: string; owner: string; invite: string };
};

export type InviteInfoResponse = {
  ok: true;
  calendar: {
    publicId: string;
    title: string;
    ownerDisplayName: string;
    timezone: string;
    startDate: string;
    dayCount: number;
  };
};

export type JoinResponse = {
  ok: true;
  calendar: { publicId: string; title: string };
  contributor: { displayName: string };
  recoveryLink: string;
};
