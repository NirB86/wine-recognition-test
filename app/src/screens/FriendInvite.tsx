// What opens from a friend's invite link (#/friend?u=…&n=…): ask to be friends, after signing in.
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { friends, myId } from "../lib/sync";
import { AccountForm } from "../components/AccountForm";
import { keepInvite } from "../lib/pendingInvite";
import { tr } from "../lib/i18n";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function FriendInvite() {
  const [params] = useSearchParams();
  const u = params.get("u") ?? "";
  const name = (params.get("n") ?? "").slice(0, 40);
  const [me, setMe] = useState<string | null | undefined>(undefined);
  const [state, setState] = useState<"idle" | "busy" | "asked" | "friends" | "self" | "error">("idle");
  const [err, setErr] = useState("");
  useEffect(() => { myId().then(setMe); }, []);
  // Not signed in yet: keep the invite; it is sent by itself once you are (lib/pendingInvite.ts).
  useEffect(() => { if (me === null && UUID.test(u)) keepInvite({ u, n: name }); }, [me, u, name]);
  // Sent by the app once you're signed in (InviteSender in App.tsx): show how it went here too.
  useEffect(() => {
    const f = (e: Event) => {
      const r = (e as CustomEvent<string>).detail;
      setMe("signed-in");
      setState(r === "friends" ? "friends" : r === "self" ? "self" : r === "asked" ? "asked" : "error");
    };
    addEventListener("cepage:invite-sent", f);
    return () => removeEventListener("cepage:invite-sent", f);
  }, []);

  async function ask() {
    setState("busy");
    try {
      const r = await friends("ask_friend", { friend: u });
      setState(r === "friends" ? "friends" : r === "self" ? "self" : r === "asked" ? "asked" : "error");
      if (r === "unknown") setErr(tr("This invite doesn't match an account."));
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); setState("error"); }
  }

  const who = name || tr("A friend");
  return (
    <div className="screen pad stack gap-14" style={{ paddingTop: 48 }}>
      {!UUID.test(u) ? (
        <>
          <h1 className="display" style={{ fontSize: 30 }}>{tr("This link doesn't open")}</h1>
          <p className="muted">{tr("Part of it may have been cut off when it was copied. Ask your friend to send it again.")}</p>
        </>
      ) : (
        <>
          <span className="eyebrow">{tr("Invite")}</span>
          <h1 className="display" style={{ fontSize: 30 }}>{tr("{name} wants to share wines with you", { name: who })}</h1>
          <p className="muted">{tr("As friends, you each see the other's stars (and notes, if they choose), on each wine and in your taste profile. Never where, with whom, or photos.")}</p>
          {me === null && state === "idle" && (
            <>
              <p className="small" style={{ margin: 0, fontWeight: 600 }}>{tr("Make a free account to connect with {name}. It takes a minute.", { name: who })}</p>
              <AccountForm />
            </>
          )}
          {me && state === "idle" && <button className="btn primary" onClick={ask}>{tr("Be friends with {name}", { name: who })}</button>}
          {state === "busy" && <p className="muted">{tr("One moment…")}</p>}
          {state === "asked" && <p className="notice small" role="status">{tr("Done. You'll be friends once {name} accepts, under Settings → Friends and sharing.", { name: who })}</p>}
          {state === "friends" && <p className="notice small" role="status">{tr("You're friends now.")}</p>}
          {state === "self" && <p className="notice small" role="status">{tr("This is your own invite: send it to a friend.")}</p>}
          {state === "error" && <p className="notice small" role="alert">{err || tr("Something went wrong. Try again later.")}</p>}
        </>
      )}
      <Link to="/" className="btn">{tr("Open my cellar")}</Link>
    </div>
  );
}
