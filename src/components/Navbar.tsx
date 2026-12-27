"use client";

import Link from "next/link";
import { useCart } from "@/context/CartContext";
import type { Theme } from "@/lib/theme";
import ThemeToggle from "./ThemeToggle";

export default function Navbar({ theme }: { theme: Theme }) {
  const { totalItems } = useCart();

  return (
    <nav
      aria-label="Main"
      className="sticky top-0 z-50 border-b border-line bg-background/90 backdrop-blur-md"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="font-heading text-2xl">
          Coffeein
        </Link>

        <div className="flex items-center gap-6 sm:gap-8">
          <Link
            href="/products"
            className="py-2 text-sm font-medium transition-colors hover:text-accent"
          >
            Shop
          </Link>
          <Link
            href="/cart"
            className="relative py-2 text-sm font-medium transition-colors hover:text-accent"
          >
            Cart{" "}
            {totalItems > 0 && (
              <span className="absolute -right-5 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-semibold text-on-accent">
                {totalItems}
                <span className="sr-only">
                  {totalItems === 1 ? " item" : " items"}
                </span>
              </span>
            )}
          </Link>
          <ThemeToggle initialTheme={theme} />
        </div>
      </div>
    </nav>
  );
}
