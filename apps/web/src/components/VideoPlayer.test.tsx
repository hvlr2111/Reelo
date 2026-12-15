// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VideoPlayer } from "@/components/VideoPlayer";
import { VideoPlaybackProvider } from "@/components/VideoPlaybackProvider";

class MockIntersectionObserver implements IntersectionObserver {
  static instances: MockIntersectionObserver[] = [];
  readonly root: Element | Document | null = null;
  readonly rootMargin: string;
  readonly thresholds: ReadonlyArray<number>;
  private readonly callback: IntersectionObserverCallback;
  private target: Element | null = null;

  constructor(
    callback: IntersectionObserverCallback,
    options: IntersectionObserverInit = {},
  ) {
    this.callback = callback;
    this.rootMargin = options.rootMargin ?? "0px";
    const threshold = options.threshold ?? 0;
    this.thresholds = Array.isArray(threshold) ? threshold : [threshold];
    MockIntersectionObserver.instances.push(this);
  }

  observe = (target: Element) => {
    this.target = target;
  };

  unobserve = () => {
    this.target = null;
  };

  disconnect = () => {
    this.target = null;
  };

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  trigger(intersectionRatio: number, isIntersecting = true) {
    if (!this.target) throw new Error("Observer has no observed target.");
    const entry = {
      target: this.target,
      isIntersecting,
      intersectionRatio,
      boundingClientRect: this.target.getBoundingClientRect(),
      intersectionRect: this.target.getBoundingClientRect(),
      rootBounds: null,
      time: Date.now(),
    } as IntersectionObserverEntry;
    this.callback([entry], this);
  }
}

function renderPlayer() {
  return render(
    <VideoPlaybackProvider>
      <VideoPlayer
        duration={24}
        height={1280}
        postId="post-1"
        poster="https://res.cloudinary.com/test/image/upload/poster.jpg"
        src="https://res.cloudinary.com/test/video/upload/video.mp4"
        width={720}
      />
    </VideoPlaybackProvider>,
  );
}

function getObserver(
  predicate: (observer: MockIntersectionObserver) => boolean,
) {
  const observer = MockIntersectionObserver.instances.find(predicate);
  if (!observer)
    throw new Error("Expected IntersectionObserver was not created.");
  return observer;
}

async function loadNearPlayer() {
  const lazyObserver = getObserver((observer) =>
    observer.rootMargin.startsWith("400px"),
  );
  await act(async () => {
    lazyObserver.trigger(1);
    await Promise.resolve();
  });
  return getObserver((observer) => observer.thresholds.includes(0.6));
}

describe("VideoPlayer", () => {
  beforeEach(() => {
    MockIntersectionObserver.instances = [];
    window.localStorage.clear();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      Object.defineProperty(this, "paused", {
        configurable: true,
        value: false,
      });
      return Promise.resolve();
    });
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      Object.defineProperty(this, "paused", {
        configurable: true,
        value: true,
      });
    });
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("starts autoplay at 60 percent visibility", async () => {
    const { container } = renderPlayer();
    const autoplayObserver = await loadNearPlayer();
    const video = container.querySelector("video");
    if (!video) throw new Error("Video element was not rendered.");

    await act(async () => {
      autoplayObserver.trigger(0.59);
      await Promise.resolve();
    });
    expect(video.play).not.toHaveBeenCalled();

    await act(async () => {
      autoplayObserver.trigger(0.6);
      await Promise.resolve();
    });
    expect(video.play).toHaveBeenCalledTimes(1);
  });

  it("loads only near the viewport and unloads when far away", async () => {
    const { container } = renderPlayer();
    const video = container.querySelector("video");
    if (!video) throw new Error("Video element was not rendered.");
    expect(video.hasAttribute("src")).toBe(false);

    await loadNearPlayer();
    expect(video.hasAttribute("src")).toBe(true);

    const distanceObserver = getObserver((observer) =>
      observer.rootMargin.startsWith("200%"),
    );
    await act(async () => {
      distanceObserver.trigger(0, false);
    });
    expect(video.hasAttribute("src")).toBe(false);
  });

  it("pauses when the document becomes hidden", async () => {
    const { container } = renderPlayer();
    const autoplayObserver = await loadNearPlayer();
    const video = container.querySelector("video");
    if (!video) throw new Error("Video element was not rendered.");

    await act(async () => {
      autoplayObserver.trigger(0.8);
      await Promise.resolve();
    });
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "hidden",
    });
    await act(async () => {
      fireEvent(document, new Event("visibilitychange"));
    });

    expect(video.pause).toHaveBeenCalled();

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    await act(async () => {
      fireEvent(document, new Event("visibilitychange"));
      await Promise.resolve();
    });
    expect(video.play).toHaveBeenCalledTimes(2);
  });

  it("uses a double tap for liking without toggling video playback", () => {
    const onDoubleTap = vi.fn();
    const { container } = render(
      <VideoPlaybackProvider>
        <VideoPlayer
          duration={24}
          height={1280}
          onDoubleTap={onDoubleTap}
          postId="post-1"
          poster="https://res.cloudinary.com/test/image/upload/poster.jpg"
          src="https://res.cloudinary.com/test/video/upload/video.mp4"
          width={720}
        />
      </VideoPlaybackProvider>,
    );
    const video = container.querySelector("video");
    if (!video) throw new Error("Video element was not rendered.");

    fireEvent.click(video);
    fireEvent.click(video);

    expect(onDoubleTap).toHaveBeenCalledTimes(1);
    expect(video.play).not.toHaveBeenCalled();
  });

  it("updates the mute button pressed state across playback preference changes", () => {
    renderPlayer();
    const muteButton = screen.getByRole("button", { name: "Mute video" });
    expect(muteButton.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(muteButton);

    expect(muteButton.getAttribute("aria-pressed")).toBe("false");
  });

  it("seeks five seconds with the progress slider arrow keys", () => {
    renderPlayer();
    const slider = screen.getByRole("slider", { name: "Video progress" });

    fireEvent.keyDown(slider, { key: "ArrowRight" });

    expect(slider.getAttribute("aria-valuenow")).toBe("5");
  });
});
