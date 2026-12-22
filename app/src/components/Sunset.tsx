// The magazine's cover picture: vineyard rows running into the hills at sunset, tinted by the wine's style.
import { useId, type ReactNode } from "react";

const SKIES: Record<string, [string, string, string, string, string]> = {
  // sky top, sky middle, sky bottom, near hill, far hill
  red: ["#E9A26B", "#B8574A", "#4E1F2A", "#4A1C27", "#6B2A35"],
  white: ["#F4D99A", "#D9A85A", "#6E5A2E", "#4F4420", "#7C6A34"],
  rose: ["#F7C6B4", "#E08A8C", "#6E2F45", "#5A2338", "#8A4560"],
  sparkling: ["#F2E3BD", "#C9B27E", "#4E4633", "#3A3426", "#655A40"],
  sweet: ["#F2C46B", "#C77A2E", "#5A2C14", "#462210", "#70401E"],
};

export function skyFor(type?: string): keyof typeof SKIES {
  const t = (type ?? "").toLowerCase();
  if (t.includes("ros")) return "rose";
  if (t.includes("white")) return "white";
  if (t.includes("sparkling")) return "sparkling";
  if (t.includes("dessert") || t.includes("fortified") || t.includes("port")) return "sweet";
  return "red";
}

export function Sunset({ type, height = 250, children }: { type?: string; height?: number; children?: ReactNode }) {
  const [a, b, c, near, far] = SKIES[skyFor(type)];
  const id = useId().replace(/:/g, "");
  return (
    <div className="sunset" style={{ height }}>
      <svg viewBox="0 0 390 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={a} /><stop offset=".55" stopColor={b} /><stop offset="1" stopColor={c} />
          </linearGradient>
          <linearGradient id={`shade${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset=".35" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".45" />
          </linearGradient>
        </defs>
        <rect width="390" height="250" fill={`url(#sky${id})`} />
        <circle cx="290" cy="92" r="34" fill="#F6D29A" opacity=".9" />
        <path d="M0 140 Q100 100 200 130 T390 118 V250 H0Z" fill={far} />
        <path d="M0 170 Q120 140 240 165 T390 155 V250 H0Z" fill={near} />
        <g stroke="#000" strokeOpacity=".35" strokeWidth="2">
          {[[-20, 160], [30, 190], [90, 220], [160, 250], [230, 280], [300, 310], [370, 340]].map(([x0, x1]) => <path key={x0} d={`M${x0} 250 L${x1} ${168 + (x1 - 160) / 30}`} />)}
        </g>
        <rect width="390" height="250" fill={`url(#shade${id})`} />
      </svg>
      {children && <div className="sunset-cap">{children}</div>}
    </div>
  );
}
