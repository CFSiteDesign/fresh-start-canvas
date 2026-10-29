import { useEffect, useState } from "react";

import { Btn, Icon } from "@/components/desk/kit";

const DISMISSED = "mm-install-dismissed";
const QUIET_DAYS = 14;

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

function dismissedRecently() {
  try {
    const at = Number(localStorage.getItem(DISMISSED) ?? 0);
    return Date.now() - at < QUIET_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

/** "Get the app": on a phone that hasn't installed the portal yet. Android gets an Install button; iPhones get the two taps. */
export function InstallApp() {
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);
  // Instagram, TikTok and the like open links in their own browser, which can't add to the home screen.
  const [inApp, setInApp] = useState(false);
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    const ua = navigator.userAgent;
    const phone = /iPhone|iPad|iPod|Android/i.test(ua);
    if (standalone || !phone || dismissedRecently()) return;
    setIos(/iPhone|iPad|iPod/i.test(ua));
    setInApp(/Instagram|FBAN|FBAV|TikTok|musical_ly|Bytedance|Snapchat|LinkedInApp|GSA\//i.test(ua));
    setShow(true);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const onInstalled = () => setShow(false);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!show) return null;
  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED, String(Date.now()));
    } catch {
      // no storage: it just shows again next time
    }
    setShow(false);
  };

  return (
    <div className="panel p-3.5 mb-5 flex items-start gap-3">
      <img src="/brand/app-icon-192.png" alt="" width={40} height={40} className="h-10 w-10 rounded-[10px] shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold text-ink">Get the app on your phone</div>
        <div className="text-[12.5px] text-secondary leading-[1.5]">
          {prompt
            ? "One tap and your portal sits on your home screen, like any other app."
            : inApp
              ? <>Open this page in {ios ? "Safari" : "Chrome"} first: tap <b className="text-ink">⋯</b> and choose <b className="text-ink">Open in {ios ? "Safari" : "browser"}</b>. Then add it to your home screen from there.</>
              : ios
              ? <>In Safari, tap <b className="text-ink">Share</b> <Icon name="external" className="inline w-3 h-3 -mt-0.5" />, then <b className="text-ink">Add to Home Screen</b>. You&apos;ll sign in once more inside the app.</>
              : <>Open your browser menu (⋮), then <b className="text-ink">Install app</b> or <b className="text-ink">Add to Home screen</b>.</>}
        </div>
        {prompt && (
          <Btn
            size="sm"
            variant="primary"
            className="mt-2"
            onClick={async () => {
              await prompt.prompt();
              const { outcome } = await prompt.userChoice;
              if (outcome === "accepted") setShow(false);
              setPrompt(null);
            }}
          >
            Install
          </Btn>
        )}
      </div>
      <button type="button" onClick={dismiss} className="text-[12px] text-muted hover:text-ink shrink-0" aria-label="Not now">
        Not now
      </button>
    </div>
  );
}
