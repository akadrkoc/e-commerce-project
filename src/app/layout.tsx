import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Bricolage_Grotesque, Figtree, Manrope, Marcellus } from "next/font/google";
import { connection } from "next/server";
import { CartProvider } from "@/context/CartContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getAppUrl } from "@/lib/env";
import { parseTheme, THEME_COLOR, THEME_COOKIE } from "@/lib/theme";
import "./globals.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });
const marcellus = Marcellus({
  variable: "--font-marcellus",
  subsets: ["latin"],
  weight: "400",
});
// Light theme only, so not preloaded for everybody else.
const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  preload: false,
});
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  preload: false,
});

async function getTheme() {
  return parseTheme((await cookies()).get(THEME_COOKIE)?.value);
}

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: THEME_COLOR[await getTheme()] };
}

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
  const theme = await getTheme();

  return (
    <html
      lang="en"
      data-theme={theme}
      className={`${manrope.variable} ${marcellus.variable} ${figtree.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-button focus:bg-accent focus:px-5 focus:py-2 focus:text-sm focus:text-on-accent"
        >
          Skip to content
        </a>
        <CartProvider>
          <Navbar theme={theme} />
          <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
