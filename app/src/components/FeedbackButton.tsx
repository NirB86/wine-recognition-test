// "Feedback": a slim tab on the screen's edge (and a row under More). A few words about what was
// hard, with the screen it was sent from, the language and the app's version. No photos, no wines.
// Sent to the account's database (supabase/community.sql: feedback), or kept until it can be.
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { sendFeedback } from "../lib/sync";
import { currentLang, tr } from "../lib/i18n";

/** Where it was sent from, without anything personal: the route, with wine ids but no search text. */
const screenOf = (path: string) => path.replace(/[?#].*$/, "").slice(0, 200);

export function FeedbackPanel({ onClose }: { onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  const loc = useLocation();
  const [text, setText] = useState("");
  const [state, setState] = useState<"" | "busy" | "sent" | "queued">("");
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { box.current?.focus(); }, []);
  async function send() {
    if (!text.trim()) return;
    setState("busy");
    const r = await sendFeedback({
      message: text.trim().slice(0, 2000), screen: screenOf(loc.pathname), lang: currentLang(), version: __BUILD__,
      device: `${innerWidth}×${innerHeight} ${/iPhone|iPad/.test(navigator.userAgent) ? "iOS" : /Android/.test(navigator.userAgent) ? "Android" : "other"}`,
    });
    setState(r);
  }
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet stack gap-12" role="dialog" aria-modal="true" aria-labelledby="fb-head" onClick={(e) => e.stopPropagation()}>
        <h2 id="fb-head" className="serif" style={{ fontSize: 24 }}>{tr("Feedback")}</h2>
        {state === "sent" || state === "queued" ? (
          <>
            <p role="status">{state === "sent" ? tr("Thank you! It's sent.") : tr("Thank you! It will be sent when the app can reach the internet.")}</p>
            <button className="btn primary" onClick={onClose}>{tr("Close")}</button>
          </>
        ) : (
          <>
            <p className="small muted">{tr("Stuck, confused, or something didn't work? Say it in your own words. The screen you're on is sent with it; nothing else.")}</p>
            <textarea ref={box} className="textarea" rows={4} maxLength={2000} aria-label={tr("Your feedback")} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={tr("e.g. I didn't know what to press after the scan")} />
            <div className="row gap-10">
              <button className="btn" style={{ flex: 1 }} onClick={onClose}>{tr("Cancel")}</button>
              <button className="btn primary" style={{ flex: 1.4 }} disabled={!text.trim() || state === "busy"} onClick={send}>{tr("Send")}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function FeedbackButton() {
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [loc.pathname]); // moving on closes it
  if (loc.pathname.startsWith("/capture")) return null; // the camera screen has no room for it
  return (
    <>
      <button className="feedback-tab" onClick={() => setOpen(true)}>{tr("Feedback")}</button>
      {open && <FeedbackPanel onClose={() => setOpen(false)} />}
    </>
  );
}
