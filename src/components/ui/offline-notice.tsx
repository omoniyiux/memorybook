"use client";

import { useEffect, useState } from "react";
import { CloudOff } from "lucide-react";

/**
 * A quiet line at the top when the connection goes.
 *
 * It exists because of what this app does when offline: words keep saving to
 * the device, uploads wait and retry themselves. Without a word about it, a
 * parent watching an upload bar stop moving assumes the app has broken and
 * starts again — which is how a photograph gets lost.
 */
export function OfflineNotice() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-honey-soft px-4 py-2 text-[0.8125rem] text-ink animate-fade"
    >
      <CloudOff size={14} strokeWidth={1.8} aria-hidden="true" />
      You&rsquo;re offline. Anything you write is kept on this device and will save when you&rsquo;re back.
    </div>
  );
}
