import type { Metadata } from "next";
import { Providers } from "../components/providers";
import "./style.css";
import { siteURL } from "../lib/site-url";

export const metadata: Metadata = {
  title: {
    default: "Pic Converter — Private image tools",
    template: "%s | Pic Converter",
  },
  description:
    "Convert, compress and edit images in your browser with pixel-by-pixel verification.",
  ...(siteURL ? { metadataBase: new URL(siteURL) } : {}),
  manifest: "/manifest.webmanifest",
  icons: "/icon.svg",
  openGraph: {
    type: "website",
    siteName: "Pic Converter",
    title: "Pic Converter",
    description: "Private image conversion with pixel-by-pixel verification.",
  },
};
export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
