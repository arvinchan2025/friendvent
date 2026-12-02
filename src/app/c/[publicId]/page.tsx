import { PublicCalendar } from "@/components/PublicCalendar";

export default async function PublicCalendarPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  return <PublicCalendar publicId={publicId} />;
}
