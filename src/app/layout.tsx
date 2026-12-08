import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "PostRule — turn postmortems into rules every change must pass",
    template: "%s · PostRule",
  },
  description:
    "PostRule converts past bugs, incidents, and postmortems into auditable, testable rules — and checks proposed changes against them before you ship. Built on Netlify Database and Netlify AI Gateway.",
  applicationName: "PostRule",
};

export const viewport: Viewport = {
  themeColor: "#0B1920",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
