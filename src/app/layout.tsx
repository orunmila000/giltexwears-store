import type { Metadata } from "next";
import "./globals.css";

const siteUrl = "https://giltexwears-store.onrender.com";
const brandDescription =
  "Shop GILTEXWEARS for premium streetwear and elevated everyday fashion in Ibadan, Nigeria. Discover baggy jeans, cargos, tees, polos, shirts, hoodies, jackets, footwear, bags and accessories. Browse the collection, add your favourites to your bag, and choose pickup or delivery. Dress Bold. Live Premium.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "GILTEXWEARS — Dress Bold. Live Premium.",
    template: "%s | GILTEXWEARS",
  },
  description: brandDescription,
  applicationName: "GILTEXWEARS",
  keywords: [
    "GILTEXWEARS",
    "premium fashion Ibadan",
    "streetwear Nigeria",
    "baggy jeans",
    "cargo trousers",
    "sneakers",
    "fashion and accessories",
  ],
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: ["/icon.svg"],
    apple: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "GILTEXWEARS",
    title: "GILTEXWEARS | Dress Bold. Live Premium.",
    description: brandDescription,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "GILTEXWEARS — Dress Bold. Live Premium.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GILTEXWEARS | Dress Bold. Live Premium.",
    description: brandDescription,
    images: ["/opengraph-image"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
