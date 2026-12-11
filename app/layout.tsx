import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Operations overview",
  description: "A clear daily view of service health, errors, and spend.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
