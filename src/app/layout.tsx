import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GILTEXWEARS | Dress Bold. Live Premium.",
  description: "Premium streetwear and luxury casual fashion. Discover baggy jeans, cargos, polos, tees, jackets, sneakers and more. Shop online with pickup and delivery in Ibadan, Nigeria.",
  metadataBase: new URL("https://giltexwears.com"),
  openGraph: { title: "GILTEXWEARS", description: "Dress Bold. Live Premium.", type: "website" }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}