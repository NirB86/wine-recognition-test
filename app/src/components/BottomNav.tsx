import { NavLink } from "react-router-dom";
import { GridIcon, MapIcon, SearchIcon } from "./Icons";

export function BottomNav() {
  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? "active" : "");
  return (
    <nav className="nav" aria-label="Main">
      <NavLink to="/" end className={cls}><SearchIcon />Search</NavLink>
      <NavLink to="/collection" className={cls}><GridIcon />Collection</NavLink>
      <NavLink to="/map" className={cls}><MapIcon />Map</NavLink>
    </nav>
  );
}
