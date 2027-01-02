// The label camera: a live picture with a wine bottle drawn over it. Line the bottle up inside the
// outline, with the label in the bracketed space, and the photo is cut to the bottle.
// Falls back to the phone's own camera when the live camera can't be opened.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CameraIcon, CloseIcon } from "../components/Icons";
import { bottleFit, FIT_H, FIT_W, toGrey } from "../lib/bottleFit";
import { savePhoto } from "../lib/db";
import { handoff } from "../lib/handoff";
import { tk, tr } from "../lib/i18n";
import { coarse, focusJudge, motion, sharpness, STEADY } from "../lib/steady";
import { warmScan } from "../lib/warmup";
import { barcodeInPhoto, findByBarcode, pendingBarcode, readBarcode, rememberBarcode } from "../lib/barcode";

const HOLD_MS = 1400; // how long the bottle must fit the outline; then the sharpest still look of that time is taken
const STILL_LOOKS = 4; // and the phone held still this many looks in a row (0.6 s) just before
const SETTLE_MS = 1500; // no photo by itself sooner than this after the camera opens (focus and exposure settle)
const SHARP_W = 160, SHARP_H = 120; // the label, small, to judge focus and stillness

// The most common bottle: a 750 ml Bordeaux, 300 mm tall and 75 mm across, with a 30 mm neck and short,
// high shoulders. Drawn in a 200 × 520 box (1 mm = 1.73 units): collar, neck, shoulders, body.
const BOTTLE = "M74 4 q0 -4 4 -4 h44 q4 0 4 4 v14 q0 4 -2 4 v92 c0 22 41 26 41 56 v340 q0 10 -10 10 h-110 q-10 0 -10 -10 v-340 c0 -30 41 -34 41 -56 v-92 q-2 0 -2 -4 z";
const VB = { w: 200, h: 520 };
const BODY_X = { x0: 35, x1: 165 }; // the body's sides
const LABEL = { x: 47, y: 280, w: 106, h: 170 }; // the label space: about 100 mm tall, 40 mm up from the base

type Box = { x: number; y: number; s: number }; // where the bottle sits on screen, and its scale

export function Capture() {
  const nav = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"starting" | "live" | "failed">("starting");
  const [size, setSize] = useState({ w: 390, h: 700 });
  const [torch, setTorch] = useState<boolean | null>(null); // null: the camera has no torch
  const [flash, setFlash] = useState(false);
  const [busy, setBusy] = useState(false);
  const [green, setGreen] = useState(false);
  const [hint, setHint] = useState<string>(tk("Fit the bottle in the outline, label in the brackets"));
  const [hold, setHold] = useState(0); // 0-1, how far through holding still
  const shootRef = useRef<(frame?: HTMLCanvasElement) => void>(() => {});
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const [params] = useSearchParams();
  // Label: the bottle camera. Barcode: the code on the back label, read as soon as it's in view.
  const [mode, setMode] = useState<"label" | "barcode">(params.get("mode") === "barcode" ? "barcode" : "label");
  const [note, setNote] = useState<string | null>(() => (pendingBarcode() ? tr("New barcode. Now photograph the front label: next time the barcode alone will find this wine.") : null));

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => { warmScan(); }, []); // the reader starts while the bottle is being aimed at

  useEffect(() => {
    let stream: MediaStream | null = null;
    let alive = true;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera API");
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        });
        if (!alive) return stream.getTracks().forEach((t) => t.stop());
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play().catch(() => {});
        const track = stream.getVideoTracks()[0];
        trackRef.current = track;
        const caps = (track.getCapabilities?.() ?? {}) as { torch?: boolean; focusMode?: string[] };
        if (caps.torch) setTorch(false);
        // Keep focusing as the bottle moves (where the browser lets a page ask: Chrome on Android).
        if (caps.focusMode?.includes("continuous"))
          await track.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => {});
        setState("live");
      } catch {
        if (alive) setState("failed");
      }
    })();
    return () => {
      alive = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Fit the bottle: 74% of the height, at most 62% of the width, a little above the middle.
  const s = Math.min((size.h * 0.74) / VB.h, (size.w * 0.62) / VB.w);
  const box: Box = { s, x: (size.w - VB.w * s) / 2, y: (size.h - VB.h * s) / 2 - size.h * 0.03 };
  const lbl = { x: box.x + LABEL.x * s, y: box.y + LABEL.y * s, w: LABEL.w * s, h: LABEL.h * s };

  /** The video's displayed size and offset (object-fit: cover), to map screen points to video pixels. */
  function cover(v: HTMLVideoElement) {
    const k = Math.max(size.w / v.videoWidth, size.h / v.videoHeight);
    return { k, ox: (size.w - v.videoWidth * k) / 2, oy: (size.h - v.videoHeight * k) / 2 };
  }

  // Watch the picture a few times a second: green when a bottle fills the outline, photo after holding still.
  useEffect(() => {
    if (state !== "live" || mode !== "label") return;
    const c = document.createElement("canvas");
    c.width = FIT_W;
    c.height = FIT_H;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    const sc = document.createElement("canvas");
    sc.width = SHARP_W;
    sc.height = SHARP_H;
    const sctx = sc.getContext("2d", { willReadFrequently: true })!;
    const judge = focusJudge();
    let last: Uint8Array | null = null;
    let streak = 0, held = 0, still = 0; // held: ms the bottle has fitted the outline; still: still looks in a row
    // The sharpest look while the bottle fits, kept at full size: the photo is that look, so a
    // hand's shake or a moment of refocusing costs nothing (no waiting for a perfect instant).
    const best = document.createElement("canvas");
    let bestScore = 0;
    const opened = Date.now(); // after a while without green, say the button works anyway
    const t = setInterval(() => {
      const v = videoRef.current;
      if (!v || !v.videoWidth || busy) return;
      const { k, ox, oy } = cover(v);
      ctx.drawImage(v, (box.x - ox) / k, (box.y - oy) / k, (VB.w * box.s) / k, (VB.h * box.s) / k, 0, 0, FIT_W, FIT_H);
      const fit = bottleFit(toGrey(ctx.getImageData(0, 0, FIT_W, FIT_H).data));
      // The label itself, sharper than the fit check, to see whether it is in focus and held still.
      sctx.drawImage(v, (lbl.x - ox) / k, (lbl.y - oy) / k, lbl.w / k, lbl.h / k, 0, 0, SHARP_W, SHARP_H);
      const g = toGrey(sctx.getImageData(0, 0, SHARP_W, SHARP_H).data);
      const small = coarse(g, SHARP_W, SHARP_H);
      const moved = last ? motion(last, small) : 255;
      last = small;
      const focus = judge(sharpness(g, SHARP_W, SHARP_H));
      still = moved < STEADY.still ? still + 1 : 0;
      streak = fit.ok ? streak + 1 : Math.min(streak, 0) - 1;
      const on = streak >= 2; // two checks in a row, so a passing flicker doesn't count
      setGreen(on);
      if (!on) { held = 0; bestScore = 0; still = 0; setHold(0); }
      else {
        held += 150;
        // A look's worth: its sharpness, only once the phone has been still a moment (a moving look smears
        // the label, and the first looks after a move are often still refocusing).
        const score = focus.sharp && still >= 2 ? focus.value : 0;
        if (score > bestScore) {
          bestScore = score;
          best.width = v.videoWidth;
          best.height = v.videoHeight;
          best.getContext("2d")!.drawImage(v, 0, 0);
        }
        setHold(Math.min(1, held / HOLD_MS));
        if (held >= HOLD_MS && bestScore > 0 && still >= STILL_LOOKS && Date.now() - opened >= SETTLE_MS) shootRef.current(best);
      }
      setHint(!on ? (Date.now() - opened > 5000 ? tk("Close enough? Tap the button to take it") : fit.hint)
        : focus.tooClose && !bestScore ? tk("Blurry: move the phone a little farther from the bottle")
          : !bestScore ? tk("Focusing… tap the label to focus")
            : tk("Hold still…"));
    }, 150);
    return () => clearInterval(t);
  }, [state, box.x, box.y, box.s, busy, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Barcode mode: look for a code a few times a second (one look at a time).
  useEffect(() => {
    if (state !== "live" || mode !== "barcode") return;
    let alive = true, looking = false;
    const t = setInterval(async () => {
      const v = videoRef.current;
      if (!v || !v.videoWidth || looking || !alive) return;
      looking = true;
      const code = await readBarcode(v).catch(() => null);
      looking = false;
      if (code && alive) { alive = false; void found(code); }
    }, 300);
    return () => { alive = false; clearInterval(t); };
  }, [state, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  async function found(code: string) {
    navigator.vibrate?.(30);
    setFlash(true);
    const hit = await findByBarcode(code);
    if (hit) return nav(`/wine/${encodeURIComponent(hit.wine.key)}`, { replace: true });
    // Not known yet: photograph the front label, and the code is saved on the wine you then pick.
    rememberBarcode(code);
    setNote(tr("New barcode. Now photograph the front label: next time the barcode alone will find this wine."));
    setMode("label");
  }

  async function pickedInBarcodeMode(f?: File) {
    if (!f) return;
    const code = await barcodeInPhoto(f).catch(() => null);
    if (code) return found(code);
    setNote(tr("No barcode found in that photo. Try a closer, sharper one, or scan the label."));
  }

  async function toggleTorch() {
    const track = (videoRef.current?.srcObject as MediaStream | null)?.getVideoTracks()[0];
    if (!track || torch === null) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
      setTorch(!torch);
    } catch { /* not supported after all */ }
  }

  /** frame: a kept look of the video at full size (the sharpest); by default the live picture. */
  async function shoot(frame?: HTMLCanvasElement) {
    const v = videoRef.current;
    if (!v || !v.videoWidth || busy) return;
    const src: CanvasImageSource = frame ?? v;
    setBusy(true);
    setFlash(true);
    // The video is shown with object-fit: cover; map the bottle's outline (with a margin) back to video pixels.
    const { k, ox, oy } = cover(v);
    const pad = 14 * box.s;
    const left = box.x + BODY_X.x0 * box.s - pad, width = (BODY_X.x1 - BODY_X.x0) * box.s + pad * 2;
    const sx = Math.max(0, (left - ox) / k), sy = Math.max(0, (box.y - pad - oy) / k);
    const sw = Math.min(v.videoWidth - sx, width / k), sh = Math.min(v.videoHeight - sy, (VB.h * box.s + pad * 2) / k);
    const c = document.createElement("canvas");
    c.width = Math.round(sw);
    c.height = Math.round(sh);
    c.getContext("2d")!.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.9));
    if (!blob) return setBusy(false);
    // The label on its own, at the camera's full sharpness: the body's width (labels wrap round), from a
    // little above the brackets to a little below. In a whole-bottle photo the label is too small to read well.
    const lx = (box.x + BODY_X.x0 * box.s - ox) / k, lw = ((BODY_X.x1 - BODY_X.x0) * box.s) / k;
    const ly = (box.y + (LABEL.y - 24) * box.s - oy) / k, lh = ((LABEL.h + 48) * box.s) / k;
    const lc = document.createElement("canvas");
    lc.width = Math.round(Math.min(lw, v.videoWidth - Math.max(0, lx)));
    lc.height = Math.round(Math.min(lh, v.videoHeight - Math.max(0, ly)));
    lc.getContext("2d")!.drawImage(src, Math.max(0, lx), Math.max(0, ly), lc.width, lc.height, 0, 0, lc.width, lc.height);
    const label = await new Promise<Blob | null>((res) => lc.toBlob(res, "image/jpeg", 0.92));
    navigator.vibrate?.(30);
    await done(blob, label ?? undefined);
  }

  shootRef.current = shoot;

  /** Tap to focus on that spot, where the camera allows it; then back to focusing continuously. */
  async function focusAt(e: React.PointerEvent) {
    const t = trackRef.current;
    const caps = (t?.getCapabilities?.() ?? {}) as { focusMode?: string[]; pointsOfInterest?: unknown };
    if (!t || !caps.focusMode?.includes("single-shot")) return;
    const x = e.clientX / size.w, y = e.clientY / size.h;
    await t.applyConstraints({ advanced: [{ focusMode: "single-shot", pointsOfInterest: [{ x, y }] } as MediaTrackConstraintSet] }).catch(() => {});
    setTimeout(() => {
      if (caps.focusMode?.includes("continuous")) t.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => {});
    }, 2000);
  }

  async function done(blob: Blob | undefined, label?: Blob) {
    if (!blob) return;
    const id = await savePhoto(blob);
    if (label) handoff.put(id, label);
    nav(`/scan/${id}${params.get("meal") ? "?meal=1" : ""}`, { replace: true }); // the sommelier's meal, for a shelf photo
  }

  return (
    <div className="capture" ref={stageRef} onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button, input, a")) void focusAt(e); }}>
      <video ref={videoRef} className="capture-video" playsInline muted autoPlay />

      {state !== "failed" && mode === "barcode" && (() => {
        const bw = size.w * 0.82, bh = Math.min(size.h * 0.22, bw * 0.55), bx = (size.w - bw) / 2, by = (size.h - bh) / 2 - size.h * 0.04;
        return (
          <svg className="capture-overlay" width={size.w} height={size.h} aria-hidden="true">
            <defs><mask id="code-hole"><rect width={size.w} height={size.h} fill="white" /><rect x={bx} y={by} width={bw} height={bh} rx="10" fill="black" /></mask></defs>
            <rect width={size.w} height={size.h} fill="rgba(24,18,16,0.72)" mask="url(#code-hole)" />
            <rect x={bx} y={by} width={bw} height={bh} rx="10" fill="none" stroke="#F4EEE3" strokeWidth="2" strokeDasharray="8 6" />
            <rect className="capture-scan" x={bx + 8} y={by} width={bw - 16} height="3" fill="#C4423C" opacity="0.85" style={{ ["--travel" as string]: `${bh - 3}px` }} />
          </svg>
        );
      })()}
      {state !== "failed" && mode === "label" && (
        <svg className="capture-overlay" width={size.w} height={size.h} aria-hidden="true">
          <defs>
            <mask id="bottle-hole">
              <rect width={size.w} height={size.h} fill="white" />
              <path d={BOTTLE} transform={`translate(${box.x} ${box.y}) scale(${box.s})`} fill="black" />
            </mask>
            <clipPath id="label-clip"><rect x={lbl.x} y={lbl.y} width={lbl.w} height={lbl.h} /></clipPath>
          </defs>
          <rect width={size.w} height={size.h} fill="rgba(24,18,16,0.72)" mask="url(#bottle-hole)" />
          <path d={BOTTLE} transform={`translate(${box.x} ${box.y}) scale(${box.s})`} fill="none"
            stroke={green ? "#3FD47A" : "#F4EEE3"} strokeWidth={(green ? 4 : 2) / box.s}
            strokeDasharray={green ? undefined : `${8 / box.s} ${6 / box.s}`} className={`capture-outline ${green ? "green" : ""}`} />
          {/* corner brackets around the label space */}
          {[[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]].map(([cx, cy, dx, dy], i) => {
            const x = lbl.x + cx * lbl.w, y = lbl.y + cy * lbl.h, L = Math.min(26, lbl.w * 0.2);
            return <path key={i} d={`M${x} ${y + dy * L} V${y} H${x + dx * L}`} stroke={green ? "#3FD47A" : "#C4423C"} strokeWidth="3.5" fill="none" strokeLinecap="round" />;
          })}
          <g clipPath="url(#label-clip)" style={{ display: green ? "none" : undefined }}>
            <rect className="capture-scan" x={lbl.x} y={lbl.y} width={lbl.w} height="3" fill="#C4423C" opacity="0.85"
              style={{ ["--travel" as string]: `${lbl.h - 3}px` }} />
          </g>
          {!green && <text x={size.w / 2} y={lbl.y + lbl.h / 2} textAnchor="middle" dominantBaseline="middle" className="capture-label-hint">{tr("label here")}</text>}
        </svg>
      )}
      {flash && <div className="capture-flash" onAnimationEnd={() => setFlash(false)} />}

      <div className="capture-top">
        <button className="capture-round" aria-label={tr("Close")} onClick={() => nav(-1)}><CloseIcon /></button>
        <span className="capture-title" role="status" aria-live="polite" data-fit={green ? "green" : "no"}>{state === "failed" ? tr("No camera") : state !== "live" ? tr("Opening the camera…") : mode === "barcode" ? tr("Point at the barcode on the back label") : tr(hint)}</span>
        {torch !== null
          ? <button className={`capture-round ${torch ? "on" : ""}`} aria-label={torch ? tr("Light off") : tr("Light on")} aria-pressed={torch} onClick={toggleTorch}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>
            </button>
          : <span style={{ width: 44 }} />}
      </div>

      {state === "failed" && (
        <div className="capture-failed stack gap-12">
          <p>{tr("The camera couldn't open here. You may need to allow it in your phone's settings, or use the phone's own camera.")}</p>
          <button className="btn primary" onClick={() => fileRef.current?.click()}><CameraIcon s={18} />{tr("Use the phone's camera")}</button>
        </div>
      )}

      {note && <div className="capture-note small" role="status">{note}</div>}

      <div className="capture-modes" role="group" aria-label={tr("What to scan")}>
        {(["label", "barcode"] as const).map((m) => (
          <button key={m} className={`capture-mode ${mode === m ? "on" : ""}`} aria-pressed={mode === m}
            onClick={() => { setMode(m); if (m === "barcode") setNote(null); }}>{m === "label" ? tr("Label") : tr("Barcode")}</button>
        ))}
      </div>

      <div className="capture-bottom">
        <button className="capture-side" onClick={() => pickRef.current?.click()} aria-label={tr("Choose a photo from your library")}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="1.8" /><path d="m21 16-5-5-9 8" /></svg>
          <span>{tr("Photos")}</span>
        </button>
        <button className={`capture-shutter ${green ? "green" : ""}`} aria-label={tr("Take the photo")} disabled={state !== "live" || busy || mode === "barcode"}
          style={mode === "barcode" ? { visibility: "hidden" } : undefined} onClick={() => shoot()}>
          <svg viewBox="0 0 80 80" width="80" height="80" aria-hidden="true">
            <circle cx="40" cy="40" r="36" fill="none" stroke="rgba(244,238,227,0.9)" strokeWidth="4" />
            {hold > 0 && <circle cx="40" cy="40" r="36" fill="none" stroke="#3FD47A" strokeWidth="5" strokeLinecap="round"
              strokeDasharray={`${hold * 226} 226`} transform="rotate(-90 40 40)" />}
          </svg>
          <span />
        </button>
        <span className="capture-side" aria-hidden="true" />
      </div>

      <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => done(e.target.files?.[0])} />
      <input ref={pickRef} type="file" accept="image/*" hidden
        onChange={(e) => (mode === "barcode" ? pickedInBarcodeMode(e.target.files?.[0]) : done(e.target.files?.[0]))} />
    </div>
  );
}
