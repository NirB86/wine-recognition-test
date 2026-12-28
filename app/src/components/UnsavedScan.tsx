// On the home screen: a wine opened from a scan and left without saving it (lib/unsaved.ts).
import { useState } from "react";
import { Link } from "react-router-dom";
import { db, ensureVintage } from "../lib/db";
import { useCollectionKeys } from "../lib/hooks";
import { tr } from "../lib/i18n";
import { clearUnsaved, readUnsaved } from "../lib/unsaved";

export function UnsavedScan() {
  const [u, setU] = useState(readUnsaved);
  const inColl = useCollectionKeys();
  if (!u || inColl.includes(u.key)) return null;
  const done = () => { clearUnsaved(u.key); setU(null); };
  return (
    <div className="notice stack gap-8" role="status" style={{ margin: "0 20px" }}>
      <span className="small"><b>{tr("Save this wine?")}</b>{" "}{tr("You scanned {wine} but haven't saved it.", { wine: u.name })}</span>
      <div className="row gap-8" style={{ flexWrap: "wrap" }}>
        <button className="btn primary" style={{ height: 38 }} onClick={async () => {
          if (await db.wines.get(u.key)) await ensureVintage(u.key, 0, { want: true });
          done();
        }}>{tr("Save to Want to try")}</button>
        <Link className="btn" style={{ height: 38 }} to={`/wine/${encodeURIComponent(u.key)}`}>{tr("Open it")}</Link>
        <button className="btn link" style={{ height: 38 }} onClick={done}>{tr("No thanks")}</button>
      </div>
    </div>
  );
}
