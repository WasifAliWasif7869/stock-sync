"use client";

import { useCallback, useEffect, useState } from "react";
import { TransformComponent, TransformWrapper, useControls } from "react-zoom-pan-pinch";
import { ChevronLeft, ChevronRight, Minus, Plus, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export interface LightboxImage {
  url: string;
  alt?: string | null;
}

interface ImageLightboxProps {
  images: LightboxImage[];
  index: number;
  onIndexChange: (index: number) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
}

const MIN_SCALE = 1;
const MAX_SCALE = 6;

function ZoomControls({ disabled }: { disabled: boolean }) {
  const { zoomIn, zoomOut, resetTransform } = useControls();

  return (
    <div className="flex items-center gap-1 rounded-full border bg-background/90 p-1 backdrop-blur">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-9 rounded-full"
        onClick={() => zoomOut()}
        disabled={disabled}
      >
        <Minus className="size-4" />
        <span className="sr-only">Zoom out</span>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-9 rounded-full"
        onClick={() => resetTransform()}
        disabled={disabled}
      >
        <RotateCcw className="size-4" />
        <span className="sr-only">Reset zoom</span>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-9 rounded-full"
        onClick={() => zoomIn()}
        disabled={disabled}
      >
        <Plus className="size-4" />
        <span className="sr-only">Zoom in</span>
      </Button>
    </div>
  );
}

export function ImageLightbox({
  images,
  index,
  onIndexChange,
  open,
  onOpenChange,
  title,
}: ImageLightboxProps) {
  const [zoomed, setZoomed] = useState(false);
  const safeIndex = Math.min(Math.max(index, 0), Math.max(images.length - 1, 0));
  const current = images[safeIndex];
  const many = images.length > 1;

  const go = useCallback(
    (delta: number) => {
      if (!many) return;
      onIndexChange((safeIndex + delta + images.length) % images.length);
    },
    [many, onIndexChange, safeIndex, images.length],
  );

  useEffect(() => {
    if (!open || !many) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, many, go]);

  if (!current) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className="flex h-[100svh] max-w-none flex-col gap-0 border-0 bg-background/98 p-0 sm:h-[90svh] sm:max-w-5xl sm:rounded-xl sm:border"
      >
        <DialogTitle className="sr-only">{title ?? "Image preview"}</DialogTitle>

        <TransformWrapper
          key={`${current.url}-${safeIndex}`}
          minScale={MIN_SCALE}
          maxScale={MAX_SCALE}
          doubleClick={{ mode: "toggle", step: 2 }}
          wheel={{ step: 0.2 }}
          pinch={{ step: 5 }}
          centerOnInit
          onTransform={(_ref, state) => setZoomed(state.scale > 1.01)}
        >
          <>
            <div className="relative min-h-0 flex-1 overflow-hidden">
              <TransformComponent
                wrapperClass="!h-full !w-full"
                contentClass="!h-full !w-full items-center justify-center"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={current.url}
                  alt={current.alt ?? title ?? ""}
                  className="max-h-full max-w-full object-contain"
                  draggable={false}
                />
              </TransformComponent>

              {many ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    className="absolute left-2 top-1/2 size-10 -translate-y-1/2 rounded-full opacity-90 sm:left-4"
                    onClick={() => go(-1)}
                  >
                    <ChevronLeft className="size-5" />
                    <span className="sr-only">Previous image</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    className="absolute right-2 top-1/2 size-10 -translate-y-1/2 rounded-full opacity-90 sm:right-4"
                    onClick={() => go(1)}
                  >
                    <ChevronRight className="size-5" />
                    <span className="sr-only">Next image</span>
                  </Button>
                </>
              ) : null}

              <div className="absolute inset-x-0 bottom-3 flex justify-center">
                <ZoomControls disabled={false} />
              </div>
            </div>

            <div className="safe-bottom flex shrink-0 items-center justify-between gap-3 border-t px-3 py-2">
              <p className="truncate text-xs text-muted-foreground">
                {zoomed ? "Drag to pan" : "Double-tap or scroll to zoom"}
              </p>
              {many ? (
                <div className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {safeIndex + 1}/{images.length}
                  </span>
                  <div className="flex gap-1.5 overflow-x-auto">
                    {images.map((image, i) => (
                      <button
                        key={`${image.url}-${i}`}
                        type="button"
                        onClick={() => onIndexChange(i)}
                        aria-label={`Image ${i + 1}`}
                        aria-current={i === safeIndex}
                        className={cn(
                          "size-10 shrink-0 overflow-hidden rounded border transition-colors",
                          i === safeIndex
                            ? "border-primary"
                            : "border-transparent opacity-60 hover:opacity-100",
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={image.url}
                          alt=""
                          className="size-full object-cover"
                          draggable={false}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </>
        </TransformWrapper>
      </DialogContent>
    </Dialog>
  );
}
