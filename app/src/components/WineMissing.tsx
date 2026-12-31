// A wine link that names no wine we have: deleted, or the link was cut off. Says so and offers a way on.
import { Link } from "react-router-dom";
import { tr } from "../lib/i18n";

export function WineMissing() {
  return (
    <div className="screen pad stack gap-14" style={{ paddingTop: 48 }}>
      <h1 className="display" style={{ fontSize: 30 }}>{tr("We couldn't find this wine")}</h1>
      <p className="muted">{tr("It may have been deleted, or part of the link was cut off.")}</p>
      <Link to="/wines?search=1" className="btn primary">{tr("Find a wine")}</Link>
      <Link to="/wines" className="btn">{tr("Open my cellar")}</Link>
    </div>
  );
}
