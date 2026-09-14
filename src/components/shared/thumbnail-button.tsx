"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageIcon, Maximize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ImageLightbox, type LightboxImage } from "@/components/shared/image-lightbox";

interface ThumbnailButtonProps {
  images: LightboxImage[];
  label: string;
  className?: string;
  sizes?: string;
}

export function ThumbnailButton({
  images,
  label,
  className,
  sizes = "36px",
}: ThumbnailButtonProps) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const first = images[0];

  if (!first) {
    return (
      <div
        className={cn(
          "flex size-9 items-center justify-center rounded border bg-muted/40",
          className,
        )}
      >
        <ImageIcon className="size-4 text-muted-foreground" />
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={`View image of ${label}`}
        onClick={() => {
          setIndex(0);
          setOpen(true);
        }}
        className={cn(
          "group relative size-9 cursor-zoom-in overflow-hidden rounded border bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <Image
          src={first.url}
          alt=""
          fill
          sizes={sizes}
          className="object-cover"
          unoptimized
        />
        <span className="absolute inset-0 hidden items-center justify-center bg-background/60 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 md:flex">
          <Maximize2 className="size-3.5" />
        </span>
      </button>

      <ImageLightbox
        images={images}
        index={index}
        onIndexChange={setIndex}
        open={open}
        onOpenChange={setOpen}
        title={label}
      />
    </>
  );
}
