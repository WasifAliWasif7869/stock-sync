"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImageIcon, Maximize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ImageLightbox } from "@/components/shared/image-lightbox";

const HOVER_ZOOM = 2.4;

export function ProductGallery({
  images,
  name,
}: {
  images: { url: string; alt: string | null }[];
  name: string;
}) {
  const [active, setActive] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const frameRef = useRef<HTMLButtonElement>(null);

  if (images.length === 0) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-lg border bg-muted/40">
        <ImageIcon className="size-10 text-muted-foreground" />
      </div>
    );
  }

  const index = Math.min(active, images.length - 1);
  const current = images[index];

  const track = (event: React.PointerEvent<HTMLButtonElement>) => {
    // Touch taps open the lightbox instead; magnifying under a finger is useless.
    if (event.pointerType !== "mouse") return;
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return;
    setOrigin({
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    });
  };

  return (
    <div className="space-y-3">
      <button
        ref={frameRef}
        type="button"
        aria-label={`Open ${name} image full screen`}
        className="group relative block aspect-square w-full cursor-zoom-in overflow-hidden rounded-lg border bg-muted/40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        onPointerMove={track}
        onPointerLeave={() => setOrigin(null)}
        onClick={() => setLightboxOpen(true)}
      >
        <Image
          src={current.url}
          alt={current.alt ?? name}
          fill
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-cover transition-transform duration-200 ease-out motion-reduce:transform-none"
          style={
            origin
              ? {
                  transform: `scale(${HOVER_ZOOM})`,
                  transformOrigin: `${origin.x}% ${origin.y}%`,
                }
              : undefined
          }
          priority
          unoptimized
        />

        <span className="pointer-events-none absolute right-2 top-2 flex items-center gap-1 rounded-full bg-background/85 px-2 py-1 text-[11px] font-medium backdrop-blur transition-opacity md:opacity-0 md:group-hover:opacity-100">
          <Maximize2 className="size-3" />
          Expand
        </span>
      </button>

      {images.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((image, i) => (
            <button
              key={image.url}
              type="button"
              className={cn(
                "relative size-16 shrink-0 overflow-hidden rounded-md border transition-colors",
                i === index ? "border-primary" : "hover:border-primary/40",
              )}
              onClick={() => setActive(i)}
              aria-label={`View image ${i + 1} of ${images.length}`}
              aria-current={i === index}
            >
              <Image
                src={image.url}
                alt=""
                fill
                sizes="64px"
                className="object-cover"
                unoptimized
              />
            </button>
          ))}
        </div>
      ) : null}

      <ImageLightbox
        images={images}
        index={index}
        onIndexChange={setActive}
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        title={name}
      />
    </div>
  );
}
