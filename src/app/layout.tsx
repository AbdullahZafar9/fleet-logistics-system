import type { Metadata } from "next";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "FleetFlow — Fleet Operations Control Room",
    template: "%s · FleetFlow",
  },
  description:
    "FleetFlow is a fleet logistics platform for vehicles, drivers, trips, fuel, maintenance and live delivery tracking.",
  keywords: ["fleet management", "logistics", "trip tracking", "Pakistan", "FleetFlow"],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="min-h-screen bg-slate-50 text-slate-950 antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
