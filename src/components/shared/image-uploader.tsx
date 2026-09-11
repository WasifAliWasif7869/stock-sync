"use client";

import { useCallback, useRef, useState } from "react";
import Image from "next/image";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export interface UploadedImage {
  key: string;
  url: string;
  alt?: string | null;
  sortOrder: number;
  isPrimary: boolean;
  width?: number | null;
  height?: number | null;
  size?: number | null;
  mimeType?: string | null;
}

interface UploadResponse {
  key: string;
  url: string;
  size: number;
  mimeType: string;
  width: number | null;
  height: number | null;
}

interface ImageUploaderProps {
  value: UploadedImage[];
  onChange: (value: UploadedImage[]) => void;
  folder: "products" | "categories" | "brands" | "settings";
  max?: number;
  disabled?: boolean;
  /** Single-image mode hides ordering and primary controls. */
  single?: boolean;
}

export function ImageUploader({
  value,
  onChange,
  folder,
  max = 8,
  disabled = false,
  single = false,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const upload = useMutation({
    mutationFn: async (files: File[]): Promise<UploadResponse[]> => {
      const results: UploadResponse[] = [];
      for (const file of files) {
        const form = new FormData();
        form.append("file", file);
        form.append("folder", folder);
        const response = await fetch("/api/uploads", { method: "POST", body: form });
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          throw new ApiClientError(
            (payload as { error?: string } | null)?.error ?? "Upload failed.",
            response.status,
          );
        }
        results.push(payload as UploadResponse);
      }
      return results;
    },
    onSuccess: (uploaded) => {
      const next = [...value];
      for (const file of uploaded) {
        if (single) {
          next.length = 0;
        }
        next.push({
          key: file.key,
          url: file.url,
          alt: null,
          sortOrder: next.length,
          isPrimary: next.length === 0,
          width: file.width,
          height: file.height,
          size: file.size,
          mimeType: file.mimeType,
        });
      }
      onChange(reindex(next));
      toast.success(uploaded.length > 1 ? "Images uploaded" : "Image uploaded");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Upload failed.");
    },
  });

  const limit = single ? 1 : max;
  const atLimit = value.length >= limit;

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const room = limit - value.length;
      const chosen = Array.from(files).slice(0, single ? 1 : Math.max(room, 0));
      if (chosen.length === 0) {
        toast.error(`You can upload at most ${limit} image${limit === 1 ? "" : "s"}.`);
        return;
      }
      upload.mutate(chosen);
    },
    [limit, value.length, single, upload],
  );

  const reindex = (images: UploadedImage[]): UploadedImage[] => {
    const withOrder = images.map((image, index) => ({ ...image, sortOrder: index }));
    if (withOrder.length > 0 && !withOrder.some((image) => image.isPrimary)) {
      withOrder[0].isPrimary = true;
    }
    return withOrder;
  };

  const remove = (key: string) => {
    const next = value.filter((image) => image.key !== key);
    onChange(reindex(next));
  };

  const makePrimary = (key: string) => {
    onChange(value.map((image) => ({ ...image, isPrimary: image.key === key })));
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(reindex(next));
  };

  return (
    <div className="space-y-3">
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-6 text-center transition-colors",
          dragging && "border-primary bg-primary/5",
          (disabled || atLimit) && "opacity-60",
        )}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled && !atLimit) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (disabled || atLimit) return;
          handleFiles(event.dataTransfer.files);
        }}
      >
        {upload.isPending ? (
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        ) : (
          <ImagePlus className="size-5 text-muted-foreground" />
        )}
        <div className="space-y-0.5">
          <p className="text-sm font-medium">
            {upload.isPending ? "Uploading…" : "Drop images here"}
          </p>
          <p className="text-xs text-muted-foreground">
            JPEG, PNG, WebP or AVIF · up to 5MB · {value.length}/{limit} used
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || atLimit || upload.isPending}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="size-3.5" />
          Choose file{single ? "" : "s"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple={!single}
          hidden
          onChange={(event) => {
            handleFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      {value.length > 0 ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {value.map((image, index) => (
            <div
              key={image.key}
              className="group relative overflow-hidden rounded-md border bg-muted/30"
            >
              <div className="relative aspect-square">
                <Image
                  src={image.url}
                  alt={image.alt ?? ""}
                  fill
                  sizes="(max-width: 640px) 50vw, 200px"
                  className="object-cover"
                  unoptimized
                />
              </div>

              {image.isPrimary && !single ? (
                <Badge
                  className="absolute left-1.5 top-1.5 text-[10px]"
                  variant="default"
                >
                  Primary
                </Badge>
              ) : null}

              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-background/90 p-1 opacity-0 backdrop-blur transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                {single ? (
                  <span className="px-1 text-[10px] text-muted-foreground">
                    {image.width && image.height ? `${image.width}×${image.height}` : ""}
                  </span>
                ) : (
                  <div className="flex items-center gap-0.5">
                    <IconButton
                      label="Move left"
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowLeft className="size-3.5" />
                    </IconButton>
                    <IconButton
                      label="Move right"
                      disabled={index === value.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowRight className="size-3.5" />
                    </IconButton>
                    <IconButton
                      label="Make primary"
                      disabled={image.isPrimary}
                      onClick={() => makePrimary(image.key)}
                    >
                      <Star
                        className={cn("size-3.5", image.isPrimary && "fill-current")}
                      />
                    </IconButton>
                  </div>
                )}
                <IconButton label="Remove" destructive onClick={() => remove(image.key)}>
                  <Trash2 className="size-3.5" />
                </IconButton>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function IconButton({
  label,
  children,
  onClick,
  disabled,
  destructive,
}: {
  label: string;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            "size-6",
            destructive && "text-destructive hover:text-destructive",
          )}
          disabled={disabled}
          onClick={onClick}
        >
          {children}
          <span className="sr-only">{label}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
