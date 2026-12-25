import { NavLink, useLocation } from "react-router-dom";
import { tr } from "../lib/i18n";

// Four tabs in plain words: the glass (home), your wines, your tastings, and More (map, profile, settings…).
export function BottomNav() {
  const { pathname } = useLocation();
  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? "active" : "");
  return (
    <nav className="nav" aria-label={tr("Main")}>
      <NavLink to="/" end className={cls}>{tr("Home")}</NavLink>
      <NavLink to="/wines" className={cls}>{tr("My wines")}</NavLink>
      <NavLink to="/collection" className={cls}>{tr("Tastings")}</NavLink>
      <NavLink to="/more" className={({ isActive }) => (isActive || pathname === "/map" ? "active" : "")}>{tr("More")}</NavLink>
    </nav>
  );
}
