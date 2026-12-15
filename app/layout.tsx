import type { Metadata } from "next";
import { siteUrl } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Fork Goodness Baked | Private dining & corporate catering",
  description:
    "Artisanal goodness for meaningful occasions and productive days, through private dining and thoughtful corporate catering.",
  applicationName: "Fork Goodness Baked",
  openGraph: {
    title: "Fork Goodness Baked",
    description:
      "Artisanal goodness for private dining, celebrations and corporate catering.",
    siteName: "Fork Goodness Baked",
    type: "website",
    locale: "en_GB",
  },
  twitter: {
    card: "summary_large_image",
    title: "Fork Goodness Baked",
    description:
      "Artisanal goodness for private dining, celebrations and corporate catering.",
  },
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-GB">
      <body className="antialiased">{children}</body>
    </html>
  );
}
