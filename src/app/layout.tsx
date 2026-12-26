import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { connection } from "next/server";
import { CartProvider } from "@/context/CartContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getAppUrl } from "@/lib/env";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(getAppUrl()),
    title: { default: "Coffeein", template: "%s | Coffeein" },
    description: "Good coffee, no compromise.",
    openGraph: { siteName: "Coffeein", type: "website" },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The CSP nonce differs per request, so no page can be prerendered.
  await connection();

  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-black focus:px-5 focus:py-2 focus:text-sm focus:text-white"
        >
          Skip to content
        </a>
        <CartProvider>
          <Navbar />
          <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
