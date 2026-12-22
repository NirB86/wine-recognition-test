import { NavLink } from "react-router-dom";
import { tr } from "../lib/i18n";

export function BottomNav() {
  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? "active" : "");
  return (
    <nav className="nav" aria-label={tr("Main")}>
      <NavLink to="/" end className={cls}>{tr("Cellar")}</NavLink>
      <NavLink to="/collection" className={cls}>{tr("Notes")}</NavLink>
      <NavLink to="/map" className={cls}>{tr("Map")}</NavLink>
    </nav>
  );
}
