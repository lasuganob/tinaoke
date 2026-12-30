import type { PlayerEvent } from "./protocol";

interface Player {
  playVideo(): void;
  pauseVideo(): void;
  destroy(): void;
}

interface YouTube {
  Player: new (element: HTMLElement, config: {
    width: string; height: string; videoId: string;
    playerVars: { origin: string; autoplay: 1; controls: 0; disablekb: 1; playsinline: 1 };
    events: {
      onStateChange(event: { data: number }): void;
      onError(event: { data: number }): void;
      onAutoplayBlocked(): void;
    };
  }) => Player;
}

declare global {
  interface Window {
    YT?: YouTube;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let loading: Promise<YouTube> | undefined;
export function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  loading ??= new Promise<YouTube>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    const timeout = window.setTimeout(reject, 15000);
    script.onerror = () => { clearTimeout(timeout); reject(); };
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timeout);
      if (window.YT?.Player) resolve(window.YT);
      else reject();
    };
    document.head.append(script);
  });
  return loading;
}

type Report = (action: PlayerEvent["action"], reason?: PlayerEvent["reason"]) => void;

export function mountPlayer(api: YouTube, slot: HTMLElement, video: string, report: Report) {
  const target = document.createElement("div");
  slot.replaceChildren(target);
  return new api.Player(target, {
    width: "100%", height: "100%", videoId: video,
    playerVars: { origin: location.origin, autoplay: 1, controls: 0, disablekb: 1, playsinline: 1 },
    events: {
      onStateChange({ data }) {
        if (data === 1) report("PLAYING");
        if (data === 2) report("PAUSED");
        if (data === 3) report("BUFFERING");
        if (data === 0) report("ENDED");
      },
      onError({ data }) {
        report("ERROR", data === 100 ? "VIDEO_UNAVAILABLE"
          : data === 101 || data === 150 ? "EMBED_DENIED" : "PLAYER_FAILURE");
      },
      onAutoplayBlocked() { report("AUTOPLAY_BLOCKED"); },
    },
  });
}
