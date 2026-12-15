// @vitest-environment jsdom
import { useEffect, useRef } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VideoPlaybackProvider } from "@/components/VideoPlaybackProvider";
import { useVideoPlayback } from "@/lib/videoPlayback";

let pausedVideos: HTMLMediaElement[] = [];

function RegisteredVideo({ id }: { id: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { muted, setMuted, registerVideo, requestPlay } = useVideoPlayback();

  useEffect(() => {
    const video = videoRef.current;
    return video ? registerVideo(id, video) : undefined;
  }, [id, registerVideo]);

  return (
    <div>
      <video aria-label={`${id} video`} ref={videoRef} />
      <button onClick={() => requestPlay(id)} type="button">
        Play {id}
      </button>
      <button onClick={() => setMuted(!muted)} type="button">
        Toggle mute
      </button>
    </div>
  );
}

describe("video playback provider", () => {
  beforeEach(() => {
    window.localStorage.clear();
    pausedVideos = [];
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      pausedVideos.push(this);
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("pauses every other registered video when playback is requested", () => {
    render(
      <VideoPlaybackProvider>
        <RegisteredVideo id="first" />
        <RegisteredVideo id="second" />
      </VideoPlaybackProvider>,
    );
    const first = screen.getByLabelText("first video") as HTMLVideoElement;
    const second = screen.getByLabelText("second video") as HTMLVideoElement;

    fireEvent.click(screen.getByRole("button", { name: "Play second" }));

    expect(pausedVideos).toEqual([first]);
    expect(pausedVideos).not.toContain(second);
  });

  it("persists mute preference and applies it to all registered videos", () => {
    const view = render(
      <VideoPlaybackProvider>
        <RegisteredVideo id="first" />
        <RegisteredVideo id="second" />
      </VideoPlaybackProvider>,
    );

    fireEvent.click(screen.getAllByRole("button", { name: "Toggle mute" })[0]!);

    expect(window.localStorage.getItem("reelo-muted")).toBe("false");
    expect(
      (screen.getByLabelText("first video") as HTMLVideoElement).muted,
    ).toBe(false);
    expect(
      (screen.getByLabelText("second video") as HTMLVideoElement).muted,
    ).toBe(false);

    view.unmount();
    render(
      <VideoPlaybackProvider>
        <RegisteredVideo id="restored" />
      </VideoPlaybackProvider>,
    );
    expect(
      (screen.getByLabelText("restored video") as HTMLVideoElement).muted,
    ).toBe(false);
  });
});
