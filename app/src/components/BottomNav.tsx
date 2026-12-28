import { NavLink, useLocation } from "react-router-dom";
import { CameraIcon } from "./Icons";
import { tr } from "../lib/i18n";

// Home, your cellar, Scan in the middle (the thing the app is for, always one tap away), your
// tastings, and More (map, profile, settings…).
export function BottomNav() {
  const { pathname } = useLocation();
  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? "active" : "");
  return (
    <nav className="nav" aria-label={tr("Main")}>
      <NavLink to="/" end className={({ isActive }) => (isActive || pathname === "/glass" ? "active" : "")}>{tr("Home")}</NavLink>
      <NavLink to="/wines" className={cls}>{tr("My wines")}</NavLink>
      <NavLink to="/capture" className="nav-scan" aria-label={tr("Scan a bottle")}><CameraIcon s={26} /></NavLink>
      <NavLink to="/collection" className={cls}>{tr("Tastings")}</NavLink>
      <NavLink to="/more" className={({ isActive }) => (isActive || pathname === "/map" ? "active" : "")}>{tr("More")}</NavLink>
    </nav>
  );
}
