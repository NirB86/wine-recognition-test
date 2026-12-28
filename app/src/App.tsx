import { Quiz } from "./screens/Quiz";
import { Pair } from "./screens/Pair";
import { useAppBadge, usePushSync } from "./components/DueCard";
import { WineList } from "./screens/WineList";
import { Start } from "./screens/Start";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { HashRouter, Route, Routes, useLocation } from "react-router-dom";
import { BottomNav } from "./components/BottomNav";
import { Welcome } from "./components/Welcome";
import { db, getSetting } from "./lib/db";
import { search } from "./lib/searchClient";
import { Collection } from "./screens/Collection";
import { Find } from "./screens/Find";
import { Home } from "./screens/Home";
import { GlassHome } from "./screens/GlassHome";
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

/** Private wines are searchable like X-Wines wines: keep the search worker's copy current. */
function PrivateSync() {
  const priv = useLiveQuery(() => db.wines.where("source").equals("private").toArray(), []);
  useEffect(() => {
    if (priv) search.setPrivate(priv.map((w) => ({ ...w, vintages: [] }))).catch(() => {});
  }, [priv]);
  useEffect(() => {
    void loadShared(); // wines others shared
    void sendLearned(); // labels learned from confirmed scans
    void moveRenamedWines().catch(() => {}); // wines merged in the wine list
    const t = setTimeout(() => void printSavedLabels().catch(() => {}), 5000); // pictures of labels saved before
    return () => clearTimeout(t);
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
  const tabs = pathname === "/" || pathname === "/glass" || pathname === "/wines" || pathname === "/collection" || pathname === "/more" || pathname === "/map";
  return (
    <div className="app">
      {import.meta.env.VITE_PREVIEW && (
        <div className="preview-warning" role="note">{tr("Preview only: wines added here may be lost. Use the app at")}{" "}
          <a href="https://nirb86.github.io/wine-recognition-test/" target="_blank" rel="noreferrer">nirb86.github.io/wine-recognition-test</a>.
        </div>
      )}
      <ScrollTop />
      <FeedbackButton />
      <Routes key={prefsRev}>
        <Route path="/" element={<Start />} />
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
        <Route path="/pair" element={<Pair />} />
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
        <Route path="*" element={<Start />} />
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
      <span className="small">{tr("Cépage works in portrait.")}</span>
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
      <Shell />
    </HashRouter>
  );
}
