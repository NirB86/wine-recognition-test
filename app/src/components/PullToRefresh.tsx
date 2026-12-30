// Pull down from the top of any screen to refresh: syncs your wines and friends' ratings and checks
// for a new version of the app (which then loads by itself). Installed apps on iPhone have no pull to
// refresh of their own, so this is the one place it happens.
import { useEffect, useRef, useState } from "react";
import { tr } from "../lib/i18n";
import { syncNow } from "../lib/sync";
import { Cork } from "./Logo";

const TRIGGER = 70, MAX = 110;

export function PullToRefresh() {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const start = useRef<number | null>(null);
  const pullRef = useRef(0);
  const busyRef = useRef(false);

  useEffect(() => {
    const blocked = (t: EventTarget | null) => {
      const el = t instanceof Element ? t : null;
      // not over the map, a camera, an open sheet or dialog, or a text box
      return !!el?.closest(".leaflet-container, .capture, input, textarea, select, [role=slider]") || !!document.querySelector(".sheet-back, [role=dialog]");
    };
    const down = (e: TouchEvent) => {
      if (busyRef.current || window.scrollY > 0 || e.touches.length !== 1 || blocked(e.target)) { start.current = null; return; }
      start.current = e.touches[0].clientY;
    };
    const move = (e: TouchEvent) => {
      if (start.current === null) return;
      const dy = e.touches[0].clientY - start.current;
      // a dead zone first, so a tap whose finger slides a little never moves anything
      if (dy <= 16 || window.scrollY > 0) { if (pullRef.current) { pullRef.current = 0; setPull(0); } return; }
      const d = Math.min(MAX, (dy - 16) * 0.5); // feels heavy, like a real pull
      pullRef.current = d; setPull(d);
      if (e.cancelable) e.preventDefault();
    };
    const up = async () => {
      if (start.current === null) return;
      start.current = null;
      const go = pullRef.current >= TRIGGER;
      pullRef.current = 0;
      if (!go) { setPull(0); return; }
      busyRef.current = true; setBusy(true); setPull(TRIGGER);
      const began = Date.now();
      try {
        await Promise.all([
          syncNow().catch(() => {}),
          navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {}),
        ]);
      } finally {
        // long enough to see that something happened
        setTimeout(() => { busyRef.current = false; setBusy(false); setPull(0); }, Math.max(0, 600 - (Date.now() - began)));
      }
    };
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", up);
    document.addEventListener("touchcancel", up);
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", up);
    };
  }, []);

  if (!pull && !busy) return null;
  const ready = pull >= TRIGGER;
  return (
    <div className="ptr" style={{ transform: `translate(-50%, ${pull - 44}px)` }} role="status" aria-live="polite">
      {/* Corkino himself: peeks in and leans as you pull, surprised when it's enough, hops while refreshing */}
      <span className={`ptr-cork ${busy ? "on" : ""}`} style={busy ? undefined : { transform: `rotate(${(pull / TRIGGER) * -18}deg)` }} aria-hidden="true">
        <Cork size={30} mood={busy ? "wink" : ready ? "wow" : "happy"} />
      </span>
      <span className="ptr-text">{busy ? tr("Refreshing…") : ready ? tr("Release to refresh") : tr("Pull to refresh")}</span>
    </div>
  );
}
