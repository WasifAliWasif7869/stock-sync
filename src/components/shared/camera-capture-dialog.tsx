"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Flashlight, FlashlightOff, Loader2, SwitchCamera } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";

type Facing = "environment" | "user";

interface TorchCapabilities extends MediaTrackCapabilities {
  torch?: boolean;
}

interface TorchConstraintSet extends MediaTrackConstraintSet {
  torch?: boolean;
}

interface TorchSettings extends MediaTrackSettings {
  torch?: boolean;
}

interface TorchConstraints extends MediaTrackConstraints {
  advanced?: TorchConstraintSet[];
}

interface CameraCaptureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCapture: (file: File) => void;
}

function messageFor(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera access was blocked. Allow it in your browser's site settings and try again.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No camera was found on this device.";
  }
  if (name === "NotReadableError") {
    return "The camera is already in use by another application.";
  }
  return "The camera could not be started.";
}

export function CameraCaptureDialog({
  open,
  onOpenChange,
  onCapture,
}: CameraCaptureDialogProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facing, setFacing] = useState<Facing>("environment");
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [mirrored, setMirrored] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [starting, setStarting] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;

    const start = async () => {
      setStarting(true);
      setError(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          window.isSecureContext
            ? "This browser does not support camera capture."
            : "Camera capture needs a secure (HTTPS) connection.",
        );
        setStarting(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: facing,
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }

        const track = stream.getVideoTracks()[0];

        // "environment" is only a preference: a laptop with one front-facing
        // camera satisfies it with that camera, and laptops commonly report no
        // facingMode at all. Anything that is not explicitly the rear camera is
        // previewed mirrored, the way every video-call app previews you.
        const settings = track?.getSettings();
        if (!cancelled) setMirrored(settings?.facingMode !== "environment");

        const capabilities = track?.getCapabilities?.() as TorchCapabilities | undefined;
        if (!cancelled) {
          setTorchSupported(Boolean(capabilities?.torch));
          setTorchOn(false);
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) {
          setHasMultipleCameras(
            devices.filter((device) => device.kind === "videoinput").length > 1,
          );
        }
      } catch (cause) {
        if (!cancelled) setError(messageFor(cause));
      } finally {
        if (!cancelled) setStarting(false);
      }
    };

    void start();

    return () => {
      cancelled = true;
      stop();
    };
  }, [open, facing, stop]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;

    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] } as TorchConstraints);
      const applied = (track.getSettings() as TorchSettings).torch;
      setTorchOn(applied ?? next);
    } catch {
      setTorchSupported(false);
      setTorchOn(false);
    }
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        onCapture(new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" }));
        onOpenChange(false);
      },
      "image/jpeg",
      0.92,
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Take a photo</DialogTitle>
          <DialogDescription>
            The photo is captured at your camera&rsquo;s full resolution and uploaded as a
            JPEG.
            {mirrored
              ? " The preview is mirrored so it feels natural; the saved photo is not, so any text stays readable."
              : ""}
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : (
          <div className="relative aspect-video overflow-hidden rounded-md bg-muted">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={cn("size-full object-cover", mirrored && "-scale-x-100")}
            />
            {starting ? (
              <div className="absolute inset-0 flex items-center justify-center bg-muted">
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : null}
          </div>
        )}

        <DialogFooter className="sm:justify-between">
          {!error && (hasMultipleCameras || torchSupported) ? (
            <div className="flex gap-2">
              {hasMultipleCameras ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setFacing(facing === "environment" ? "user" : "environment")
                  }
                >
                  <SwitchCamera className="size-4" />
                  Switch camera
                </Button>
              ) : null}

              {torchSupported ? (
                <Button
                  type="button"
                  variant={torchOn ? "default" : "outline"}
                  size="sm"
                  aria-pressed={torchOn}
                  disabled={starting}
                  onClick={() => void toggleTorch()}
                >
                  {torchOn ? (
                    <Flashlight className="size-4" />
                  ) : (
                    <FlashlightOff className="size-4" />
                  )}
                  Flash
                </Button>
              ) : null}
            </div>
          ) : (
            <span />
          )}

          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={capture} disabled={starting || Boolean(error)}>
              <Camera className="size-4" />
              Capture
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
