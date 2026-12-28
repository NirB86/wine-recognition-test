// Me: your taste, then everything else, one tap away and out of the way. Wine list and dinner are on Home.
import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronIcon } from "../components/Icons";
import { FeedbackPanel } from "../components/FeedbackButton";
import { InstallHelp } from "../components/InstallTip";
import { tk, tr } from "../lib/i18n";

const ROWS: [string, string, string][] = [
  ["/glasses", tk("Glasses"), tk("Which glass for which wine, how much to pour, how many swirls")],
  ["/profile", tk("Taste profile"), tk("What you love, and what to try next")],
  ["/quiz", tk("Taste quiz"), tk("Five quick questions: which wines will you like?")],
  ["/map", tk("Map"), tk("Where your wines come from")],
  ["/find", tk("Find by style"), tk("Browse by colour, country and grape")],
  ["/glass", tk("Practice glass"), tk("Practise swirling, smelling and rating")],
  ["/settings#friends", tk("Friends and sharing"), tk("Invite friends, see their ratings")],
  ["/settings", tk("Settings"), tk("Account, language, backup")],
];

export function More() {
  const [feedback, setFeedback] = useState(false);
  const [install, setInstall] = useState(false);
  return (
    <div className="screen with-nav">
      <div className="pad top"><h1 className="display" style={{ fontSize: 32 }}>{tr("Me")}</h1></div>
      <div className="pad stack" style={{ paddingTop: 12 }}>
        <div className="list">
          {ROWS.map(([to, title, sub]) => (
            <Link key={to} to={to} className="list-row" style={{ color: "var(--text)" }}>
              <span className="grow stack gap-2"><span style={{ fontSize: 16, fontWeight: 600 }}>{tr(title)}</span><span className="tiny muted">{tr(sub)}</span></span>
              <span className="gold row"><ChevronIcon /></span>
            </Link>
          ))}
          <button className="list-row" style={{ color: "var(--text)", textAlign: "start" }} onClick={() => setInstall(true)}>
            <span className="grow stack gap-2"><span style={{ fontSize: 16, fontWeight: 600 }}>{tr("Put Cépage on your home screen")}</span><span className="tiny muted">{tr("Opens like an app, full screen")}</span></span>
            <span className="gold row"><ChevronIcon /></span>
          </button>
          <button className="list-row" style={{ color: "var(--text)", textAlign: "start" }} onClick={() => setFeedback(true)}>
            <span className="grow stack gap-2"><span style={{ fontSize: 16, fontWeight: 600 }}>{tr("Feedback")}</span><span className="tiny muted">{tr("Stuck or confused? Tell us")}</span></span>
            <span className="gold row"><ChevronIcon /></span>
          </button>
        </div>
      </div>
      {feedback && <FeedbackPanel onClose={() => setFeedback(false)} />}
      {install && <InstallHelp onClose={() => setInstall(false)} />}
    </div>
  );
}
