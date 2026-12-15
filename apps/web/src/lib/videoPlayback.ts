import { createContext, useContext } from "react";

export interface VideoPlaybackValue {
  muted: boolean;
  setMuted: (muted: boolean) => void;
  registerVideo: (id: string, video: HTMLVideoElement) => () => void;
  requestPlay: (id: string) => void;
}

export const VideoPlaybackContext = createContext<VideoPlaybackValue | null>(
  null,
);

export function useVideoPlayback(): VideoPlaybackValue {
  const context = useContext(VideoPlaybackContext);
  if (!context) {
    throw new Error(
      "useVideoPlayback must be used within a VideoPlaybackProvider.",
    );
  }
  return context;
}
