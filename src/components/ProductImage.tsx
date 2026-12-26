"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

type Props = Omit<ImageProps, "fill" | "onError">;

/** Fills its positioned parent, or shows a placeholder if loading fails. */
export default function ProductImage({ alt, ...props }: Props) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className="flex h-full w-full items-center justify-center text-3xl"
      >
        &#9749;
      </span>
    );
  }
  return <Image {...props} alt={alt} fill onError={() => setFailed(true)} />;
}
