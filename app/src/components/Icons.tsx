// Line icons from the mockups.
const base = { fill: "none", stroke: "currentColor", strokeWidth: 2, "aria-hidden": true } as const;

export const SearchIcon = ({ s = 22 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...base}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
);
export const GridIcon = ({ s = 22 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...base}>
    <rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" />
    <rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" />
  </svg>
);
export const MapIcon = ({ s = 22 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...base} strokeLinejoin="round"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path d="M9 4v14M15 6v14" /></svg>
);
export const CameraIcon = ({ s = 22 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...base} strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
);
export const CloseIcon = ({ s = 18 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...base}><path d="M6 6l12 12M18 6L6 18" /></svg>
);
export const BackIcon = ({ s = 18 }) => (
  <svg className="flip-rtl" width={s} height={s} viewBox="0 0 24 24" {...base}><path d="M15 5l-7 7 7 7" /></svg>
);
export const ChevronIcon = ({ s = 18 }) => (
  <svg className="flip-rtl" width={s} height={s} viewBox="0 0 24 24" {...base}><path d="M9 5l7 7-7 7" /></svg>
);
export const PlusIcon = ({ s = 16 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...base}><path d="M12 5v14M5 12h14" /></svg>
);
export const CheckIcon = ({ s = 18 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...base} strokeWidth={2.5}><path d="M5 12l5 5 9-10" /></svg>
);
export const StarIcon = ({ s = 18 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...base} strokeWidth={2.2} strokeLinejoin="round">
    <path d="M12 4l2.2 5.2L20 10l-4.4 3.6L17 19l-5-3-5 3 1.4-5.4L4 10l5.8-.8z" />
  </svg>
);
export const BookmarkIcon = ({ s = 16, filled = false }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...base} fill={filled ? "currentColor" : "none"} strokeLinejoin="round"><path d="M6 4h12v16l-6-4-6 4z" /></svg>
);
export const GearIcon = ({ s = 20 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...base}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
);
export const ShareIcon = ({ s = 18 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" {...base} fill="none" strokeLinejoin="round"><path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7" /></svg>
);
export const PinIcon = ({ s = 12 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: "-1px" }}><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg>
);
