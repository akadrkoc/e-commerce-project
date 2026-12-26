import type { Metadata } from "next";
import Message from "@/components/Message";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <Message title="Page not found">
      This page doesn&apos;t exist or the product is no longer available.
    </Message>
  );
}
