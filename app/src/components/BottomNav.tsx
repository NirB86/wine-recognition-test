import { NavLink, useLocation } from "react-router-dom";
import { tr } from "../lib/i18n";

// Four tabs, each with an icon: Home (the big Scan button lives there), My wines (cellar, tasted,
// want to try), Sommelier (which wine to buy for tonight) and Me (taste profile, quiz, map, settings…).
const HomeI = () => <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d="M3 11l9-7 9 7M5.5 9.5V20h13V9.5" /></svg>;
const BottleI = () => <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d="M9.5 3h5M10.5 3v5l-3 4v9h9v-9l-3-4V3" /></svg>;
const SommI = () => <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d="M7 3h10c0 5-2 8-5 8s-5-3-5-8zM12 11v8M8 21h8M7.5 6.5h9" /></svg>;
const MeI = () => <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>;

export function BottomNav() {
  const { pathname } = useLocation();
  const on = (paths: string[]) => ({ isActive }: { isActive: boolean }) => (isActive || paths.includes(pathname) ? "active" : "");
  return (
    <nav className="nav nav3" aria-label={tr("Main")}>
      <NavLink to="/" end className={on([])}><HomeI /><span>{tr("Home")}</span></NavLink>
      <NavLink to="/wines" className={on(["/collection"])}><BottleI /><span>{tr("My wines")}</span></NavLink>
      <NavLink to="/sommelier" className={on([])}><SommI /><span>{tr("Sommelier")}</span></NavLink>
      <NavLink to="/more" className={on(["/map", "/profile", "/glass"])}><MeI /><span>{tr("Me")}</span></NavLink>
    </nav>
  );
}
