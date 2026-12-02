import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Friendvent — a calendar made by your people",
  description:
    "A private, collaborative advent-style calendar. Invite friends, claim a day, and reveal one message at a time.",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
