import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, LoaderCircle, UploadCloud, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { createPost } from "@/lib/usersApi";
import { uploadToCloudinary, validateMediaFile } from "@/lib/upload";
import type { CloudinaryUpload, UploadResourceType } from "@/lib/upload";
import { useQueryClient } from "@tanstack/react-query";

type SubmitState = "idle" | "uploading" | "saving" | "error";

export function CreatePostPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [resourceType, setResourceType] = useState<UploadResourceType | null>(
    null,
  );
  const [duration, setDuration] = useState<number | undefined>();
  const [fileError, setFileError] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [state, setState] = useState<SubmitState>("idle");
  const [progress, setProgress] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState<CloudinaryUpload | null>(null);
  const previewUrl = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );
  const busy = state === "uploading" || state === "saving";

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      abortRef.current?.abort();
    };
  }, [previewUrl]);

  useEffect(() => {
    if (state !== "uploading") return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [state]);

  const chooseFile = useCallback(async (nextFile?: File) => {
    if (!nextFile) return;
    setFileError(null);
    setUploaded(null);
    setFile(null);
    setResourceType(null);
    setDuration(undefined);

    try {
      const validated = await validateMediaFile(nextFile);
      setFile(nextFile);
      setResourceType(validated.resourceType);
      setDuration(validated.duration);
      setSubmitError(null);
    } catch (error) {
      setFileError(
        error instanceof Error
          ? error.message
          : "This file cannot be uploaded.",
      );
      if (inputRef.current) inputRef.current.value = "";
    }
  }, []);

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const pasted = Array.from(event.clipboardData?.items ?? [])
        .find((item) => item.type.startsWith("image/"))
        ?.getAsFile();
      if (pasted) void chooseFile(pasted);
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [chooseFile]);

  const submit = async () => {
    if (!file || !resourceType || busy) return;
    setSubmitError(null);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let asset = uploaded;
      if (!asset) {
        setState("uploading");
        setProgress(0);
        asset = await uploadToCloudinary(
          file,
          "post",
          setProgress,
          controller.signal,
        );
        setUploaded(asset);
      }

      setState("saving");
      const post = await createPost({
        mediaUrl: asset.secure_url,
        publicId: asset.public_id,
        mediaType: asset.resource_type === "video" ? "VIDEO" : "IMAGE",
        width: asset.width,
        height: asset.height,
        ...((asset.duration ?? duration)
          ? { duration: asset.duration ?? duration }
          : {}),
        caption: caption.trim(),
      });

      setState("idle");
      toast.success("Posted!");
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
      void queryClient.invalidateQueries({ queryKey: ["user-posts"] });
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      navigate(`/p/${encodeURIComponent(post.id)}`);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setState("idle");
        setSubmitError(null);
        toast.info("Upload cancelled.");
      } else {
        const message =
          error instanceof Error ? error.message : "Unable to publish post.";
        setSubmitError(message);
        setState("error");
        toast.error(message);
      }
    } finally {
      abortRef.current = null;
    }
  };

  const captionPreview = caption.split(/(#[a-zA-Z0-9_]+)/g);

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Create a post</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Share a photo or short video with your community.
        </p>
      </header>

      <Card className="space-y-5 p-4 sm:p-6">
        {!file ? (
          <div
            aria-label="Choose a photo or video to upload"
            className={`flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-9 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
              dragOver
                ? "border-primary bg-primary/10"
                : "border-border hover:border-primary/60 hover:bg-muted/40"
            }`}
            onClick={() => inputRef.current?.click()}
            onDragEnter={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              setDragOver(false);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              void chooseFile(event.dataTransfer.files[0]);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            role="button"
            tabIndex={0}
          >
            <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <UploadCloud aria-hidden="true" className="size-7" />
            </span>
            <h2 className="text-lg font-bold tracking-tight">
              Drag a moment here
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              or choose a photo or video from your device
            </p>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Images: JPEG, PNG, WebP or GIF · up to 10 MB
              <br />
              Videos: MP4, WebM or MOV · up to 50 MB · max 60 seconds
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="media-frame relative mx-auto aspect-[4/5] max-h-[34rem] bg-muted">
              {previewUrl && resourceType === "video" ? (
                <video
                  aria-label="Selected video preview"
                  className="size-full object-cover"
                  controls
                  loop
                  muted
                  playsInline
                  preload="metadata"
                  src={previewUrl}
                />
              ) : (
                <img
                  alt="Selected upload preview"
                  className="size-full object-cover"
                  height={800}
                  src={previewUrl ?? ""}
                  width={640}
                />
              )}
              <Button
                aria-label="Remove selected file"
                className="absolute right-3 top-3 bg-background/90"
                disabled={busy}
                onClick={() => {
                  setFile(null);
                  setUploaded(null);
                  setResourceType(null);
                  setDuration(undefined);
                  if (inputRef.current) inputRef.current.value = "";
                }}
                size="icon"
                type="button"
                variant="outline"
              >
                <X aria-hidden="true" />
              </Button>
            </div>
            <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span className="min-w-0 truncate">{file.name}</span>
              <span className="shrink-0">
                {(file.size / (1024 * 1024)).toFixed(1)} MB
              </span>
            </div>
          </div>
        )}

        <input
          aria-label="Choose a photo or video"
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
          className="hidden"
          onChange={(event) => void chooseFile(event.target.files?.[0])}
          ref={inputRef}
          type="file"
        />
        {fileError && (
          <p className="text-sm text-destructive" role="alert">
            {fileError}
          </p>
        )}
        {!file && (
          <Button
            className="w-full"
            onClick={() => inputRef.current?.click()}
            type="button"
            variant="outline"
          >
            <ImagePlus aria-hidden="true" />
            Choose file
          </Button>
        )}

        <div className="space-y-2">
          <label className="text-sm font-semibold" htmlFor="post-caption">
            Caption
          </label>
          <Textarea
            aria-describedby="caption-count caption-hashtags"
            id="post-caption"
            maxLength={2200}
            onChange={(event) => setCaption(event.target.value)}
            placeholder="Write a caption…"
            rows={4}
            value={caption}
          />
          <div className="flex justify-between gap-3 text-xs text-muted-foreground">
            <span id="caption-hashtags">Use #hashtags</span>
            <span className="tabular-nums" id="caption-count">
              {caption.length}/2200
            </span>
          </div>
          {caption && (
            <p
              aria-label="Caption hashtag preview"
              className="whitespace-pre-wrap break-words rounded-xl bg-muted/50 p-3 text-sm"
            >
              {captionPreview.map((part, index) =>
                part.startsWith("#") ? (
                  <span className="font-semibold text-primary" key={index}>
                    {part}
                  </span>
                ) : (
                  <span key={index}>{part}</span>
                ),
              )}
            </p>
          )}
        </div>

        {state === "uploading" && (
          <div className="space-y-2" aria-live="polite">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span>Uploading media…</span>
              <span className="tabular-nums">{progress}%</span>
            </div>
            <div
              aria-label="Upload progress"
              aria-valuemax={100}
              aria-valuemin={0}
              aria-valuenow={progress}
              className="h-2 overflow-hidden rounded-full bg-muted"
              role="progressbar"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${progress}%` }}
              />
            </div>
            <Button
              className="w-full"
              onClick={() => abortRef.current?.abort()}
              type="button"
              variant="outline"
            >
              Cancel upload
            </Button>
          </div>
        )}
        {state === "saving" && (
          <p aria-live="polite" className="flex items-center gap-2 text-sm">
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            Saving your post…
          </p>
        )}
        {submitError && (
          <p className="text-sm text-destructive" role="alert">
            {submitError}
          </p>
        )}

        <Button
          className="w-full"
          disabled={!file || !resourceType || busy}
          onClick={() => void submit()}
          size="lg"
          type="button"
        >
          {state === "uploading" ? (
            <>
              <LoaderCircle aria-hidden="true" className="animate-spin" />
              Uploading {progress}%
            </>
          ) : state === "saving" ? (
            <>
              <LoaderCircle aria-hidden="true" className="animate-spin" />
              Saving…
            </>
          ) : state === "error" ? (
            "Try again"
          ) : (
            <>
              <ImagePlus aria-hidden="true" />
              Share post
            </>
          )}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Your upload goes directly to Cloudinary; the app server never receives
          the file.
        </p>
      </Card>
    </div>
  );
}
