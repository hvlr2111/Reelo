import { useCallback, useMemo, useRef, useState } from "react";
import type { PropsWithChildren } from "react";
import { VideoPlaybackContext } from "@/lib/videoPlayback";

const STORAGE_KEY = "reelo-muted";

function readMutedPreference(): boolean {
  return window.localStorage.getItem(STORAGE_KEY) !== "false";
}

export function VideoPlaybackProvider({ children }: PropsWithChildren) {
  const [muted, setMutedState] = useState(readMutedPreference);
  const mutedRef = useRef(muted);
  const videos = useRef(new Map<string, HTMLVideoElement>());

  const setMuted = useCallback((nextMuted: boolean) => {
    mutedRef.current = nextMuted;
    window.localStorage.setItem(STORAGE_KEY, String(nextMuted));
    for (const video of videos.current.values()) {
      video.muted = nextMuted;
    }
    setMutedState(nextMuted);
  }, []);

  const registerVideo = useCallback((id: string, video: HTMLVideoElement) => {
    video.muted = mutedRef.current;
    videos.current.set(id, video);
    return () => {
      if (videos.current.get(id) === video) videos.current.delete(id);
    };
  }, []);

  const requestPlay = useCallback((id: string) => {
    for (const [registeredId, video] of videos.current) {
      if (registeredId !== id) video.pause();
    }
  }, []);

  const value = useMemo(
    () => ({ muted, setMuted, registerVideo, requestPlay }),
    [muted, setMuted, registerVideo, requestPlay],
  );

  return (
    <VideoPlaybackContext.Provider value={value}>
      {children}
    </VideoPlaybackContext.Provider>
  );
}
