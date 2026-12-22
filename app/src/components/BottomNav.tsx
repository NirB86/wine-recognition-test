import { NavLink } from "react-router-dom";

export function BottomNav() {
  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? "active" : "");
  return (
    <nav className="nav" aria-label="Main">
      <NavLink to="/" end className={cls}>Cellar</NavLink>
      <NavLink to="/collection" className={cls}>Notes</NavLink>
      <NavLink to="/map" className={cls}>Map</NavLink>
    </nav>
  );
}
