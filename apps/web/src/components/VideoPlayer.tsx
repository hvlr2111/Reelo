import { memo, useCallback, useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import {
  Heart,
  LoaderCircle,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useVideoPlayback } from "@/lib/videoPlayback";
import { cld } from "@/lib/cloudinary";
import { cldVideo } from "@/lib/cloudinaryVideo";

export interface VideoPlayerProps {
  src: string;
  poster: string | null;
  width: number | null;
  height: number | null;
  duration: number | null;
  postId: string;
  priority?: boolean;
  onDoubleTap?: () => void;
}

type FlashIcon = "play" | "pause" | null;

function isSaveDataEnabled(): boolean {
  if (!("connection" in navigator)) return false;
  const connection: unknown = navigator.connection;
  return (
    typeof connection === "object" &&
    connection !== null &&
    "saveData" in connection &&
    connection.saveData === true
  );
}

function formatTime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safeSeconds / 60)}:${String(safeSeconds % 60).padStart(2, "0")}`;
}

function getAspectRatio(width: number | null, height: number | null): number {
  if (!width || !height || height <= 0) return 4 / 5;
  return Math.min(1.91, Math.max(4 / 5, width / height));
}

export const VideoPlayer = memo(function VideoPlayer({
  src,
  poster,
  width,
  height,
  duration,
  postId,
  priority = false,
  onDoubleTap,
}: VideoPlayerProps) {
  const playerId = useId();
  const registrationId = `${postId}:${playerId}`;
  const { muted, setMuted, registerVideo, requestPlay } = useVideoPlayback();
  const reducedMotion = useReducedMotion();
  const autoplayAllowed = reducedMotion !== true && !isSaveDataEnabled();
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playingRef = useRef(false);
  const inViewRef = useRef(false);
  const manualPauseRef = useRef(false);
  const pendingPlayRef = useRef(false);
  const wasPlayingWhenHiddenRef = useRef(false);
  const scrubbingRef = useRef(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const burstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef(0);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isPosterLoaded, setIsPosterLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [flashIcon, setFlashIcon] = useState<FlashIcon>(null);
  const [showLikeBurst, setShowLikeBurst] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(duration ?? 0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const videoSrc = cldVideo(src) ?? src;
  const posterSrc = cld(poster, { width: priority ? 1200 : 960 });
  const totalDuration =
    duration && duration > 0 ? duration : Math.max(0, mediaDuration);
  const aspectRatio = getAspectRatio(width, height);

  const pausePlayback = useCallback((manual = false) => {
    const video = videoRef.current;
    if (manual) manualPauseRef.current = true;
    if (video && !video.paused) video.pause();
    playingRef.current = false;
    setIsPlaying(false);
  }, []);

  const startPlayback = useCallback(
    async (source: "manual" | "autoplay" | "visibility") => {
      const video = videoRef.current;
      if (!video || hasError) return;
      if (
        source === "autoplay" &&
        (!autoplayAllowed || manualPauseRef.current)
      ) {
        return;
      }
      if (source === "manual") manualPauseRef.current = false;
      if (!video.hasAttribute("src")) {
        pendingPlayRef.current = true;
        setShouldLoad(true);
        return;
      }

      pendingPlayRef.current = false;
      requestPlay(registrationId);
      setAutoplayBlocked(false);
      try {
        await video.play();
        playingRef.current = true;
        setIsPlaying(true);
        setIsBuffering(false);
      } catch {
        playingRef.current = false;
        setIsPlaying(false);
        setAutoplayBlocked(true);
      }
    },
    [autoplayAllowed, hasError, registrationId, requestPlay],
  );

  const togglePlayback = useCallback(() => {
    if (playingRef.current) {
      pausePlayback(true);
      setFlashIcon("pause");
    } else {
      manualPauseRef.current = false;
      setFlashIcon("play");
      void startPlayback("manual");
    }
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlashIcon(null), 550);
  }, [pausePlayback, startPlayback]);

  const handleTap = useCallback(() => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
      if (onDoubleTap) {
        onDoubleTap();
        setShowLikeBurst(true);
        if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
        burstTimerRef.current = window.setTimeout(
          () => setShowLikeBurst(false),
          750,
        );
      } else {
        togglePlayback();
      }
      return;
    }

    lastTapRef.current = now;
    tapTimerRef.current = window.setTimeout(() => {
      lastTapRef.current = 0;
      togglePlayback();
    }, 280);
  }, [onDoubleTap, togglePlayback]);

  const showError = useCallback(() => {
    setHasError(true);
    setIsBuffering(false);
    pausePlayback();
  }, [pausePlayback]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    return registerVideo(registrationId, video);
  }, [registerVideo, registrationId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (typeof IntersectionObserver === "undefined") {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
        }
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => !entry.isIntersecting)) {
          pendingPlayRef.current = false;
          setShouldLoad(false);
          pausePlayback();
        }
      },
      { rootMargin: "200% 0px" },
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, [pausePlayback]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visible = entry.isIntersecting && entry.intersectionRatio >= 0.6;
        inViewRef.current = visible;
        setIsInView(visible);
        if (!visible) {
          manualPauseRef.current = false;
          pausePlayback();
        } else if (autoplayAllowed && document.visibilityState === "visible") {
          void startPlayback("autoplay");
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, [autoplayAllowed, pausePlayback, startPlayback]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!shouldLoad) {
      pendingPlayRef.current = false;
      pausePlayback();
      if (video.hasAttribute("src")) {
        video.removeAttribute("src");
        video.load();
      }
      return;
    }

    if (video.getAttribute("src") !== videoSrc) {
      video.load();
    }
    if (pendingPlayRef.current) {
      void startPlayback("manual");
    }
  }, [pausePlayback, shouldLoad, startPlayback, videoSrc]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        wasPlayingWhenHiddenRef.current = playingRef.current;
        pausePlayback();
      } else if (wasPlayingWhenHiddenRef.current && inViewRef.current) {
        wasPlayingWhenHiddenRef.current = false;
        void startPlayback("visibility");
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [pausePlayback, startPlayback]);

  useEffect(() => {
    if (!isPlaying) return;
    let frame = 0;
    const updateTime = () => {
      const video = videoRef.current;
      if (video) {
        setCurrentTime(video.currentTime);
        if (Number.isFinite(video.duration)) {
          setMediaDuration(video.duration);
        }
      }
      frame = window.requestAnimationFrame(updateTime);
    };
    frame = window.requestAnimationFrame(updateTime);
    return () => window.cancelAnimationFrame(frame);
  }, [isPlaying]);

  useEffect(
    () => () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    },
    [],
  );

  const seekTo = useCallback(
    (time: number) => {
      const video = videoRef.current;
      if (!video || totalDuration <= 0) return;
      const nextTime = Math.min(totalDuration, Math.max(0, time));
      video.currentTime = nextTime;
      setCurrentTime(nextTime);
    },
    [totalDuration],
  );

  const seekFromPointer = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const bounds = event.currentTarget.getBoundingClientRect();
      if (bounds.width <= 0 || totalDuration <= 0) return;
      const fraction = Math.min(
        1,
        Math.max(0, (event.clientX - bounds.left) / bounds.width),
      );
      seekTo(fraction * totalDuration);
    },
    [seekTo, totalDuration],
  );

  const onContainerKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return;
      const key = event.key.toLowerCase();
      if (key === " " || key === "k") {
        event.preventDefault();
        togglePlayback();
      } else if (key === "m") {
        event.preventDefault();
        setMuted(!muted);
      } else if (key === "arrowleft" || key === "arrowright") {
        event.preventDefault();
        seekTo(currentTime + (key === "arrowright" ? 5 : -5));
      }
    },
    [currentTime, muted, seekTo, setMuted, togglePlayback],
  );

  const retry = useCallback(() => {
    const video = videoRef.current;
    setHasError(false);
    setAutoplayBlocked(false);
    setShouldLoad(true);
    pendingPlayRef.current = true;
    if (video) {
      video.load();
    }
  }, []);

  return (
    <div
      aria-label={`Video player for post ${postId}`}
      className="media-frame group relative block w-full bg-black text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      onKeyDown={onContainerKeyDown}
      ref={containerRef}
      role="group"
      style={{ aspectRatio: String(aspectRatio) }}
      tabIndex={0}
    >
      {!isPosterLoaded && posterSrc && (
        <Skeleton className="shimmer absolute inset-0 z-0 size-full rounded-none" />
      )}
      {posterSrc && (
        <img
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 size-full object-cover"
          fetchPriority={priority ? "high" : "auto"}
          height={height ?? 1200}
          loading={priority ? "eager" : "lazy"}
          onLoad={() => setIsPosterLoaded(true)}
          onError={() => setIsPosterLoaded(true)}
          src={posterSrc}
          width={width ?? 960}
        />
      )}
      <div className="absolute inset-0 z-10 cursor-pointer" onClick={handleTap}>
        <video
          aria-label={`Video by post ${postId}`}
          className="size-full object-cover"
          loop
          muted={muted}
          onCanPlay={() => setIsBuffering(false)}
          onDurationChange={(event) => {
            if (Number.isFinite(event.currentTarget.duration)) {
              setMediaDuration(event.currentTarget.duration);
            }
          }}
          onError={showError}
          onLoadedData={() => setIsBuffering(false)}
          onLoadedMetadata={(event) => {
            const node = event.currentTarget;
            if (Number.isFinite(node.duration)) setMediaDuration(node.duration);
            setCurrentTime(node.currentTime);
          }}
          onPause={() => {
            playingRef.current = false;
            setIsPlaying(false);
          }}
          onPlay={() => {
            requestPlay(registrationId);
            playingRef.current = true;
            setIsPlaying(true);
            setAutoplayBlocked(false);
          }}
          onStalled={() => setIsBuffering(true)}
          onTimeUpdate={(event) =>
            setCurrentTime(event.currentTarget.currentTime)
          }
          onWaiting={() => setIsBuffering(true)}
          playsInline
          poster={posterSrc}
          preload="metadata"
          ref={videoRef}
          src={shouldLoad ? videoSrc : undefined}
        />
      </div>

      {isBuffering && shouldLoad && !hasError && (
        <LoaderCircle
          aria-label="Buffering video"
          className="pointer-events-none absolute left-1/2 top-1/2 z-20 size-9 -translate-x-1/2 -translate-y-1/2 animate-spin text-white drop-shadow"
          role="status"
        />
      )}

      {!isPlaying && !hasError && (
        <Button
          aria-label="Play video"
          className="absolute left-1/2 top-1/2 z-20 size-14 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/55 text-white shadow-lg backdrop-blur-sm hover:bg-black/70"
          onClick={(event) => {
            event.stopPropagation();
            handleTap();
          }}
          size="icon"
          variant="ghost"
        >
          <Play aria-hidden="true" className="ml-1 size-7 fill-current" />
        </Button>
      )}

      {flashIcon && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 z-30 grid size-16 place-items-center rounded-full bg-black/50 text-white animate-video-control-flash"
        >
          {flashIcon === "play" ? (
            <Play className="ml-1 size-8 fill-current" />
          ) : (
            <Pause className="size-8 fill-current" />
          )}
          {showLikeBurst && (
            <Heart
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 z-30 size-24 -translate-x-1/2 -translate-y-1/2 motion-safe:animate-heart-pop fill-white text-white drop-shadow-lg"
            />
          )}
        </span>
      )}

      {!isPlaying && totalDuration > 0 && (
        <span className="glass absolute right-3 top-3 z-20 rounded-md border-white/15 bg-black/45 px-2 py-1 text-xs font-semibold text-white">
          {formatTime(totalDuration)}
        </span>
      )}

      <Button
        aria-label="Mute video"
        aria-pressed={muted}
        className="glass absolute bottom-4 right-3 z-30 size-10 rounded-full border-white/15 bg-black/45 p-0 text-white hover:bg-black/65"
        onClick={(event) => {
          event.stopPropagation();
          setMuted(!muted);
        }}
        size="icon"
        variant="ghost"
      >
        {muted ? (
          <VolumeX aria-hidden="true" className="size-5" />
        ) : (
          <Volume2 aria-hidden="true" className="size-5" />
        )}
      </Button>

      <div
        aria-label="Video progress"
        aria-valuemax={Math.max(totalDuration, 1)}
        aria-valuemin={0}
        aria-valuenow={Math.min(currentTime, Math.max(totalDuration, 1))}
        aria-valuetext={`${formatTime(currentTime)} of ${formatTime(totalDuration)}`}
        className="absolute inset-x-0 bottom-0 z-30 flex h-3 cursor-pointer touch-none items-end"
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          event.stopPropagation();
          seekTo(currentTime + (event.key === "ArrowRight" ? 5 : -5));
        }}
        onPointerCancel={() => {
          scrubbingRef.current = false;
          setIsScrubbing(false);
        }}
        onPointerDown={(event) => {
          event.preventDefault();
          scrubbingRef.current = true;
          setIsScrubbing(true);
          if (typeof event.currentTarget.setPointerCapture === "function") {
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          seekFromPointer(event);
        }}
        onPointerMove={(event) => {
          if (scrubbingRef.current) seekFromPointer(event);
        }}
        onPointerUp={(event) => {
          if (scrubbingRef.current) seekFromPointer(event);
          scrubbingRef.current = false;
          setIsScrubbing(false);
          if (
            typeof event.currentTarget.hasPointerCapture === "function" &&
            event.currentTarget.hasPointerCapture(event.pointerId)
          ) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
        }}
        role="slider"
        tabIndex={0}
      >
        <span className="h-1 w-full bg-white/40 transition-[height] group-hover:h-1.5">
          <span
            className="block h-full bg-brand-gradient"
            style={{
              width: `${totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0}%`,
            }}
          />
        </span>
        {isScrubbing && <span className="sr-only">Seeking video</span>}
      </div>

      {hasError && (
        <div
          className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-black/75 px-5 text-center"
          role="alert"
        >
          <p className="text-sm font-medium">This video couldn’t be played.</p>
          <Button onClick={retry} size="sm" variant="outline">
            Retry
          </Button>
        </div>
      )}
      {autoplayBlocked && !isPlaying && !hasError && (
        <span className="sr-only" role="status">
          Autoplay is unavailable. Press play to start the video.
        </span>
      )}
      {isInView && !autoplayAllowed && !isPlaying && (
        <span className="sr-only" role="status">
          Autoplay is disabled by your motion or data-saving preference.
        </span>
      )}
    </div>
  );
});
