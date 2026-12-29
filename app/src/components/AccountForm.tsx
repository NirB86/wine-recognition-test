// Create an account or sign in: one form, plain words, used in Settings, on a friend's invite and on Me.
// Creating asks for a name too, so friends know who you are.
import { useId, useState } from "react";
import { getSetting, setSetting } from "../lib/db";
import { resetPassword, signIn, signUp } from "../lib/sync";
import { tr } from "../lib/i18n";
import { useEffect } from "react";

/** Supabase's messages, in plain words. */
export function plainAuthError(m: string): string {
  if (/invalid login credentials/i.test(m)) return tr("Wrong email or password.");
  if (/already registered|already exists/i.test(m)) return tr("This email already has an account. Sign in instead.");
  if (/email not confirmed/i.test(m)) return tr("Open the link we emailed you first, then sign in here.");
  if (/password should be|at least 6/i.test(m)) return tr("The password needs at least 6 characters.");
  if (/rate limit|too many|security purposes/i.test(m)) return tr("Too many tries. Wait a minute and try again.");
  if (/invalid.*email|email.*invalid/i.test(m)) return tr("That email address doesn't look right.");
  if (/fetch|network/i.test(m)) return tr("No connection. Try again when you're online.");
  return m;
}

export function AccountForm({ start = "create", onDone }: { start?: "create" | "signin"; onDone?: () => void }) {
  const [mode, setMode] = useState<"create" | "signin">(start);
  const id = useId();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; good?: boolean } | null>(null);
  useEffect(() => { getSetting("shareName", "").then((n) => setName((x) => x || n)); }, []);

  const creating = mode === "create";
  const ready = /\S+@\S+\.\S+/.test(email.trim()) && password.length >= 6 && (!creating || name.trim().length > 0);

  async function go() {
    setBusy(true);
    setMsg(null);
    try {
      if (creating) {
        await setSetting("shareName", name.trim().slice(0, 60));
        window.dispatchEvent(new CustomEvent("cepage:prefs-changed"));
        const confirm = await signUp(email.trim(), password);
        if (confirm) { setMsg({ text: tr("Almost done: we emailed a link to {email}. Open it, then come back here and sign in.", { email: email.trim() }), good: true }); setMode("signin"); }
        else onDone?.();
      } else {
        await signIn(email.trim(), password);
        onDone?.();
      }
    } catch (e) {
      setMsg({ text: plainAuthError(e instanceof Error ? e.message : String(e)) });
    } finally {
      setBusy(false);
    }
  }

  async function forgot() {
    if (!/\S+@\S+\.\S+/.test(email.trim())) return setMsg({ text: tr("Type your email above first.") });
    setBusy(true);
    try { await resetPassword(email.trim()); setMsg({ text: tr("We emailed a link to set a new password."), good: true }); }
    catch (e) { setMsg({ text: plainAuthError(e instanceof Error ? e.message : String(e)) }); }
    finally { setBusy(false); }
  }

  return (
    <form className="stack gap-12 account-form" onSubmit={(e) => { e.preventDefault(); if (ready && !busy) void go(); }}>
      <div className="account-tabs" role="tablist" aria-label={tr("Account")}>
        <button type="button" role="tab" aria-selected={creating} className={creating ? "on" : ""} onClick={() => { setMode("create"); setMsg(null); }}>{tr("New here")}</button>
        <button type="button" role="tab" aria-selected={!creating} className={!creating ? "on" : ""} onClick={() => { setMode("signin"); setMsg(null); }}>{tr("I have an account")}</button>
      </div>
      {creating && (
        <label className="stack gap-6">
          <span className="label">{tr("Your name, as friends see it")}</span>
          <input className="input" autoComplete="given-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder={tr("e.g. Dana")} />
        </label>
      )}
      <label className="stack gap-6">
        <span className="label">{tr("Email")}</span>
        <input className="input" type="email" inputMode="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <div className="stack gap-6">
        <label className="label" htmlFor={`${id}-pw`}>{tr("Password")}</label>
        <div className="row gap-8">
          <input id={`${id}-pw`} className="input grow" type={show ? "text" : "password"} autoComplete={creating ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" className="btn" style={{ height: 48 }} onClick={() => setShow(!show)} aria-pressed={show}>{show ? tr("Hide") : tr("Show")}</button>
        </div>
        {creating && <span className="tiny muted">{tr("At least 6 characters.")}</span>}
      </div>
      <button type="submit" className="btn primary" disabled={busy || !ready}>{busy ? tr("One moment…") : creating ? tr("Create my account") : tr("Sign in")}</button>
      {!creating && <button type="button" className="btn link small" style={{ padding: 0, alignSelf: "flex-start" }} disabled={busy} onClick={forgot}>{tr("Forgot the password?")}</button>}
      {msg && <div className={`notice small ${msg.good ? "" : "error"}`} role={msg.good ? "status" : "alert"}>{msg.text}</div>}
      <span className="tiny muted">{tr("Free. Your wines are kept safe and the same on every phone. Friends see only what you choose to share.")}{" "}{tr("The words the app reads on labels are shared to improve recognition, never photos; you can turn this off in Settings.")}</span>
    </form>
  );
}
