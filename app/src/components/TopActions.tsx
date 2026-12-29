// Search and Settings: the same two buttons, in the same place, at the top of every tab.
import { Link } from "react-router-dom";
import { GearIcon, SearchIcon } from "./Icons";
import { tr } from "../lib/i18n";

export function TopActions({ onSearch }: { onSearch?: () => void }) {
  return (
    <div className="top-actions">
      {onSearch
        ? <button onClick={onSearch} aria-label={tr("Search: have I tasted it?")} className="icon-btn"><SearchIcon /></button>
        : <Link to="/wines?search=1" aria-label={tr("Search: have I tasted it?")} className="icon-btn"><SearchIcon /></Link>}
      <Link to="/settings" aria-label={tr("Settings")} className="icon-btn"><GearIcon /></Link>
    </div>
  );
}
