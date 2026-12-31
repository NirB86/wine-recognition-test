import { fillPlaces } from "./lib/fillPlaces";
import { Quiz } from "./screens/Quiz";
import { PullToRefresh } from "./components/PullToRefresh";
import { Pair } from "./screens/Pair";
import { Sommelier } from "./screens/Sommelier";
import { useAppBadge, usePushSync } from "./components/DueCard";
import { WineList } from "./screens/WineList";
import { Bring } from "./screens/Bring";
import { Receipt } from "./screens/Receipt";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { HashRouter, Route, Routes, useLocation } from "react-router-dom";
import { BottomNav } from "./components/BottomNav";
import { Welcome } from "./components/Welcome";
import { db, getSetting } from "./lib/db";
import { search } from "./lib/searchClient";
import { startPrefetch } from "./lib/warmup";
import { Collection } from "./screens/Collection";
import { Find } from "./screens/Find";
import { Home } from "./screens/Home";
import { GlassHome } from "./screens/GlassHome";
import { Sheet } from "./components/Sheet";
import { sendInviteWhenSignedIn } from "./lib/pendingInvite";
import { setNewPassword, takeLinkResult, type LinkResult } from "./lib/sync";
import { plainAuthError } from "./components/AccountForm";
import { Glasses } from "./screens/Glasses";
import { Wheel } from "./screens/Wheel";
import { MapScreen } from "./screens/Map";
import { PrivateWine } from "./screens/PrivateWine";
import { Scan } from "./screens/Scan";
import { Capture } from "./screens/Capture";
import { Profile } from "./screens/Profile";
import { Settings } from "./screens/Settings";
import { SharedWine } from "./screens/SharedWine";
import { TastingForm } from "./screens/Tasting";
import { WineCard } from "./screens/WineCard";
import { currentLang, tr } from "./lib/i18n";
import { loadShared, type FriendTasting } from "./lib/community";
import { printSavedLabels, sendLearned } from "./lib/labelMemory";
import { moveRenamedWines } from "./lib/moved";
import { FeedbackButton } from "./components/FeedbackButton";
import { More } from "./screens/More";
import { InstallTip } from "./components/InstallTip";
import { FriendInvite } from "./screens/FriendInvite";
import { OfflineNote } from "./components/Moments";

/** Private wines are searchable like X-Wines wines: keep the search worker's copy current. */
function PrivateSync() {
  const priv = useLiveQuery(() => db.wines.where("source").equals("private").toArray(), []);
  useEffect(() => {
    if (priv) search.setPrivate(priv.map((w) => ({ ...w, vintages: [] }))).catch(() => {});
  }, [priv]);
  useEffect(() => startPrefetch(), []); // the scan's files, in the background (lib/warmup.ts)
  useEffect(() => {
    void loadShared(); // wines others shared
    void sendLearned(); // labels learned from confirmed scans
    void moveRenamedWines().catch(() => {}); // wines merged in the wine list
    const t = setTimeout(() => void printSavedLabels().catch(() => {}), 5000); // pictures of labels saved before
    const t2 = setTimeout(() => void fillPlaces().catch(() => {}), 8000); // wines saved with no region (lib/place.ts)
    return () => { clearTimeout(t); clearTimeout(t2); };
  }, []);
  // What makes a wine likelier in a scan, beyond your own wines: friends' wines, and home (Israel in Hebrew).
  const prefs = useLiveQuery(async () => {
    const friends = await getSetting<FriendTasting[]>("friendTastings", []);
    return { friends: [...new Set(friends.map((f) => f.wine_key))], home: currentLang() === "he" ? "Israel" : null };
  }, []);
  useEffect(() => {
    if (prefs) search.setPrefs(prefs).catch(() => {});
  }, [prefs]);
  return null;
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0); // newer browsers return a promise here, which React must not receive
  }, [pathname]);
  return null;
}

function Shell() {
  const { pathname } = useLocation();
  // A currency chosen on another device arrives with sync: draw the screens again with it.
  const [prefsRev, setPrefsRev] = useState(0);
  useEffect(() => {
    const f = () => setPrefsRev((n) => n + 1);
    window.addEventListener("cepage:prefs-from-account", f);
    return () => window.removeEventListener("cepage:prefs-from-account", f);
  }, []);
  const tabs = pathname === "/" || pathname === "/glass" || pathname === "/wines" || pathname === "/collection" || pathname === "/more" || pathname === "/sommelier" || pathname === "/map";
  return (
    <div className="app">
      {import.meta.env.VITE_PREVIEW && (
        <div className="preview-warning" role="note">{tr("Preview only: wines added here may be lost. Use the app at")}{" "}
          <a href="https://corkino.app/" target="_blank" rel="noreferrer">corkino.app</a>.
        </div>
      )}
      <ScrollTop />
      <FeedbackButton />
      <OfflineNote />
      <PullToRefresh />
      <Routes key={prefsRev}>
        <Route path="/" element={<Sommelier />} />
        <Route path="/glass" element={<GlassHome />} />
        <Route path="/glasses" element={<Glasses />} />
        <Route path="/wines" element={<Home />} />
        <Route path="/wheel" element={<Wheel />} />
        <Route path="/collection" element={<Collection />} />
        <Route path="/map" element={<MapScreen />} />
        <Route path="/more" element={<More />} />
        <Route path="/scan/:photoId" element={<Scan />} />
        <Route path="/capture" element={<Capture />} />
        <Route path="/list" element={<WineList />} />
        <Route path="/bring" element={<Bring />} />
        <Route path="/receipt" element={<Receipt />} />
        <Route path="/pair" element={<Pair />} />
        <Route path="/sommelier" element={<Sommelier />} />
        <Route path="/quiz" element={<Quiz />} />
        <Route path="/find" element={<Find />} />
        <Route path="/add" element={<PrivateWine />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/shared" element={<SharedWine />} />
        <Route path="/friend" element={<FriendInvite />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/wine/:key" element={<WineCard />} />
        <Route path="/wine/:key/details" element={<WineCard />} />
        <Route path="/wine/:key/taste" element={<TastingForm />} />
        <Route path="*" element={<Sommelier />} />
      </Routes>
      {tabs && <BottomNav />}
      <Welcome />
      <InstallTip />
    </div>
  );
}

/** Phones turned sideways: the app is portrait only (iPhone ignores the manifest's orientation). */
function TurnUpright() {
  return (
    <div className="turn-upright" role="alert">
      <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true"><rect x="18" y="6" width="20" height="38" rx="4" fill="none" stroke="currentColor" strokeWidth="2.4" /><path d="M8 40a20 20 0 0 0 16 12M20 52l4 0 0-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
      <b>{tr("Turn your phone upright")}</b>
      <span className="small">{tr("Corkino works in portrait.")}</span>
    </div>
  );
}

export function App() {
  useAppBadge();
  usePushSync();
  return (
    // Hash URLs work on any static host and when opened from the home screen.
    <HashRouter>
      <TurnUpright />
      <PrivateSync />
      <InviteSender />
      <EmailLinkNote />
      <Shell />
    </HashRouter>
  );
}

/** A friend's invite opened before signing in is sent once you are: a short note says so, on any screen. */
function InviteSender() {
  const [note, setNote] = useState("");
  useEffect(() => sendInviteWhenSignedIn((r, p) => {
    dispatchEvent(new CustomEvent("cepage:invite-sent", { detail: r }));
    const who = p.n || tr("your friend");
    setNote(r === "friends" ? tr("You're friends with {name} now.", { name: who }) : r === "asked" ? tr("Asked to be friends with {name}. You'll be connected once they accept.", { name: who }) : "");
  }), []);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(""), 7000); return () => clearTimeout(t); }, [note]);
  return note ? <div className="toast" role="status" onClick={() => setNote("")}>{note}</div> : null;
}

/** Back from one of our emails: signed in, a form for the new password, or why the link didn't work. */
function EmailLinkNote() {
  const [r, setR] = useState<LinkResult | null>(() => takeLinkResult());
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => { const f = () => setR(takeLinkResult()); addEventListener("cepage:email-link", f); return () => removeEventListener("cepage:email-link", f); }, []);
  useEffect(() => { if (!r || r.kind === "recovery") return; const t = setTimeout(() => setR(null), 9000); return () => clearTimeout(t); }, [r]);
  if (!r) return null;
  if (r.kind === "recovery") return (
    <Sheet title={tr("Choose a new password")} onClose={() => setR(null)}>
      <form className="stack gap-12" onSubmit={async (e) => { e.preventDefault(); try { await setNewPassword(pw); setR({ kind: "signed-in", message: tr("New password saved. You're signed in.") }); } catch (err) { setMsg(plainAuthError(err instanceof Error ? err.message : String(err))); } }}>
        <label className="stack gap-6"><span className="label">{tr("New password")}</span>
          <input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <span className="tiny muted">{tr("At least 6 characters.")}</span>
        <button className="btn primary" disabled={pw.length < 6}>{tr("Save")}</button>
        {msg && <div className="notice small error" role="alert">{msg}</div>}
      </form>
    </Sheet>
  );
  return <div className="toast" role="status" onClick={() => setR(null)}>{r.kind === "error" ? tr("That email link didn't work: {why}. Sign in with your email and password instead.", { why: r.message ?? "" }) : r.message ?? tr("Your email is confirmed. You're signed in.")}</div>;
}
