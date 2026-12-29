// Me: your taste, then everything else, one tap away and out of the way. Wine list and dinner are on Home.
import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronIcon } from "../components/Icons";
import { FeedbackPanel } from "../components/FeedbackButton";
import { InstallHelp } from "../components/InstallTip";
import { tk, tr } from "../lib/i18n";
import { TopActions } from "../components/TopActions";
import { useEffect } from "react";
import { onStatus, type SyncStatus } from "../lib/sync";
import { AccountForm } from "../components/AccountForm";
import { Sheet } from "../components/Sheet";

const ROWS: [string, string, string][] = [
  ["/glasses", tk("Glasses"), tk("Which glass for which wine, how much to pour, how many swirls")],
  ["/profile", tk("Taste profile"), tk("What you love, and what to try next")],
  ["/quiz", tk("Taste quiz"), tk("Five quick questions: which wines will you like?")],
  ["/map", tk("Map"), tk("Where your wines come from")],
  ["/find", tk("Find by style"), tk("Browse by colour, country and grape")],
  ["/glass", tk("Practice glass"), tk("Practise swirling, smelling and rating")],
  ["/settings#friends", tk("Friends and sharing"), tk("Invite friends, see their ratings")],
];

export function More() {
  const [feedback, setFeedback] = useState(false);
  const [install, setInstall] = useState(false);
  return (
    <div className="screen with-nav">
      <header className="start-top"><h1 className="display" style={{ fontSize: 30, margin: 0 }}>{tr("Me")}</h1><TopActions /></header>
      <div className="pad stack gap-12" style={{ paddingTop: 12 }}>
        <AccountCard />
        <div className="list">
          {ROWS.map(([to, title, sub]) => (
            <Link key={to} to={to} className="list-row" style={{ color: "var(--text)" }}>
              <span className="grow stack gap-2"><span style={{ fontSize: 16, fontWeight: 600 }}>{tr(title)}</span><span className="tiny muted">{tr(sub)}</span></span>
              <span className="gold row"><ChevronIcon /></span>
            </Link>
          ))}
          <button className="list-row" style={{ color: "var(--text)", textAlign: "start" }} onClick={() => setInstall(true)}>
            <span className="grow stack gap-2"><span style={{ fontSize: 16, fontWeight: 600 }}>{tr("Put Corkino on your home screen")}</span><span className="tiny muted">{tr("Opens like an app, full screen")}</span></span>
            <span className="gold row"><ChevronIcon /></span>
          </button>
          <button className="list-row" style={{ color: "var(--text)", textAlign: "start" }} onClick={() => setFeedback(true)}>
            <span className="grow stack gap-2"><span style={{ fontSize: 16, fontWeight: 600 }}>{tr("Feedback")}</span><span className="tiny muted">{tr("Stuck or confused? Tell us")}</span></span>
            <span className="gold row"><ChevronIcon /></span>
          </button>
        </div>
        <Privacy />
      </div>
      {feedback && <FeedbackPanel onClose={() => setFeedback(false)} />}
      {install && <InstallHelp onClose={() => setInstall(false)} />}
    </div>
  );
}

/** Top of Me: make an account (one tap opens the form), or who you're signed in as. */
function AccountCard() {
  const [st, setSt] = useState<SyncStatus>({ state: "off" });
  const [open, setOpen] = useState(false);
  useEffect(() => onStatus(setSt), []);
  if (st.state === "off") return null; // accounts not set up for this site
  if (st.state === "signed-out") return (
    <>
      <div className="account-card">
        <b style={{ fontSize: 17 }}>{tr("Make a free account")}</b>
        <span className="small">{tr("Your wines stay safe and the same on every phone, and you can share them with friends.")}</span>
        <button className="btn primary" onClick={() => setOpen(true)}>{tr("Create account or sign in")}</button>
      </div>
      {open && <Sheet title={tr("Your account")} onClose={() => setOpen(false)}><AccountForm onDone={() => setOpen(false)} /></Sheet>}
    </>
  );
  return (
    <Link to="/settings#account" className="list-row account-on" style={{ color: "var(--text)" }}>
      <span className="grow stack gap-2"><span style={{ fontWeight: 600 }}>{st.email}</span>
        <span className="tiny muted">{st.state === "error" ? tr("Sync failed: tap to see why") : st.state === "offline" ? tr("Offline. Changes will sync when you're back online.") : tr("Signed in: your wines are backed up")}</span></span>
      <span className="gold row"><ChevronIcon /></span>
    </Link>
  );
}

/** What the app keeps and where, in plain words. Closed until tapped. */
function Privacy() {
  const lines = [
    tk("Your wines, notes and photos stay on this phone."),
    tk("When you sign in, they are also backed up to your account, so you can use another phone. Only you see them, unless you share wines with friends."),
    tk("When you sign in, Corkino keeps the words it read on your scans, without the photos, to get better at reading labels."),
    tk("Feedback you send comes to the people who make Corkino, with the screen you were on."),
    tk("To show regions and facts, Corkino looks up places and wine names on OpenStreetMap and Wikipedia, and barcodes on Open Food Facts."),
    tk("No ads, and nothing is sold."),
  ];
  return (
    <details className="list privacy">
      <summary className="list-row" style={{ color: "var(--text)" }}>
        <span className="grow stack gap-2"><span style={{ fontSize: 16, fontWeight: 600 }}>{tr("Your privacy")}</span><span className="tiny muted">{tr("What Corkino keeps, and where")}</span></span>
        <span className="gold row privacy-chev"><ChevronIcon /></span>
      </summary>
      <ul className="privacy-list">{lines.map((l) => <li key={l}>{tr(l)}</li>)}</ul>
    </details>
  );
}
