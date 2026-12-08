"use client";

import * as React from "react";
import { Upload, X, Replace, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CharacterAvatar } from "@/components/features/character-avatar";
import { cn } from "@/lib/utils";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;

interface AvatarUploaderProps {
  name: string;
  characterId?: string;
  value: string | null;
  onChange: (url: string | null, resolvedCharacterId?: string) => void;
  onReportClick?: () => void;
}

export function AvatarUploader({
  name,
  characterId,
  value,
  onChange,
  onReportClick,
}: AvatarUploaderProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [isUploading, setIsUploading] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);

  // Cropper state
  const [cropSource, setCropSource] = React.useState<string | null>(null);
  const [zoom, setZoom] = React.useState(1);

  async function cropTo3by4Blob(
    src: string,
    zoomLevel: number
  ): Promise<Blob> {
    const img = new Image();
    img.src = src;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Failed to load image."));
    });

    const targetW = 768;
    const targetH = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable.");

    const imgRatio = img.width / img.height;
    const targetRatio = 3 / 4;

    let srcW = img.width;
    let srcH = img.height;
    if (imgRatio > targetRatio) {
      srcW = img.height * targetRatio;
    } else {
      srcH = img.width / targetRatio;
    }

    srcW = srcW / zoomLevel;
    srcH = srcH / zoomLevel;
    const srcX = (img.width - srcW) / 2;
    const srcY = (img.height - srcH) / 2;

    ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, targetW, targetH);

    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Failed to encode image."));
        },
        "image/webp",
        0.9
      );
    });
  }

  function handleFileSelection(file: File | undefined) {
    if (!file) return;
    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Only JPEG, PNG, and WebP images are allowed.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Image must be 2 MB or smaller.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setZoom(1);
    setCropSource(objectUrl);
  }

  async function handleConfirmCropAndUpload() {
    if (!cropSource) return;
    setIsUploading(true);
    setProgress(25);
    setError(null);

    try {
      const croppedBlob = await cropTo3by4Blob(cropSource, zoom);
      setProgress(55);

      const formData = new FormData();
      formData.append(
        "file",
        new File([croppedBlob], "avatar.webp", { type: "image/webp" })
      );
      if (characterId) {
        formData.append("characterId", characterId);
      }

      const res = await fetch("/api/avatars", {
        method: "POST",
        body: formData,
      });

      setProgress(90);

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setError(err?.error?.message ?? "Upload failed. Please try again.");
        return;
      }

      const data = (await res.json()) as {
        url: string;
        characterId: string;
      };
      onChange(data.url, data.characterId);
      URL.revokeObjectURL(cropSource);
      setCropSource(null);
      setProgress(100);
    } catch {
      setError("Could not process or upload image.");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleRemove() {
    setError(null);
    if (characterId && value && !value.startsWith("gradient:")) {
      await fetch(`/api/avatars/${characterId}`, { method: "DELETE" }).catch(
        () => null
      );
    }
    onChange(null);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="w-32 shrink-0 overflow-hidden rounded-card border border-border">
          <CharacterAvatar name={name || "New Character"} avatarUrl={value} />
        </div>

        <div className="flex-1 space-y-2.5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFileSelection(e.dataTransfer.files?.[0]);
            }}
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-card border border-dashed p-4 text-center transition-colors",
              isDragging
                ? "border-primary bg-primary/10"
                : "border-border bg-surface-2/50 hover:border-primary/60"
            )}
          >
            <Upload
              className="h-5 w-5 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-xs text-muted-foreground">
              Drag &amp; drop a 3:4 image, or click to browse (JPEG, PNG, WebP,
              max 2 MB)
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                {value && !value.startsWith("gradient:") ? (
                  <>
                    <Replace className="h-3.5 w-3.5" aria-hidden="true" />
                    Replace
                  </>
                ) : (
                  "Choose image"
                )}
              </Button>
              {value && !value.startsWith("gradient:") && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => void handleRemove()}
                  disabled={isUploading}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </Button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label="Upload character avatar"
              onChange={(e) => {
                handleFileSelection(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Avatars must show adult characters only. No real people&apos;s
              photos.
            </span>
            {onReportClick && (
              <button
                type="button"
                onClick={onReportClick}
                className="inline-flex shrink-0 items-center gap-1 text-muted-foreground hover:text-foreground"
              >
                <Flag className="h-3 w-3" aria-hidden="true" />
                Report
              </button>
            )}
          </div>

          {error && (
            <p role="alert" className="text-xs text-danger">
              {error}
            </p>
          )}
        </div>
      </div>

      {cropSource && (
        <div className="rounded-card border border-border bg-surface p-4 space-y-3">
          <p className="text-xs font-medium text-foreground">
            Crop avatar (3:4 aspect ratio)
          </p>
          <div className="mx-auto aspect-[3/4] w-44 overflow-hidden rounded-card border border-border bg-surface-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cropSource}
              alt="Crop preview"
              style={{ transform: `scale(${zoom})` }}
              className="h-full w-full object-cover transition-transform"
            />
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="avatar-zoom" className="text-xs text-muted-foreground">
              Zoom
            </label>
            <input
              id="avatar-zoom"
              type="range"
              min="1"
              max="2.2"
              step="0.05"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="flex-1"
            />
          </div>
          {isUploading && (
            <div className="h-1.5 w-full overflow-hidden rounded-chip bg-surface-2">
              <div
                className="h-full bg-brand-gradient transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isUploading}
              onClick={() => {
                URL.revokeObjectURL(cropSource);
                setCropSource(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              isLoading={isUploading}
              onClick={() => void handleConfirmCropAndUpload()}
            >
              Crop &amp; Upload
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
