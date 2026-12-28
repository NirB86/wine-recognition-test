// Real flags, drawn small (30 × 20), for the countries whose flag is more than plain stripes.
// Countries not listed here keep the striped flag of their region theme (regions.ts).

function star(cx: number, cy: number, r: number, fill: string, points = 5, stroke?: string) {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const rr = i % 2 ? r * 0.42 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `<polygon points="${pts.join(" ")}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="0.5"` : ""}/>`;
}

/** The Union Jack in a w × h box at the top left. */
function unionJack(w: number, h: number) {
  return `<rect width="${w}" height="${h}" fill="#012169"/>` +
    `<path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="#fff" stroke-width="${h * 0.2}"/>` +
    `<path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="#C8102E" stroke-width="${h * 0.08}"/>` +
    `<path d="M${w / 2} 0V${h}M0 ${h / 2}H${w}" stroke="#fff" stroke-width="${h * 0.33}"/>` +
    `<path d="M${w / 2} 0V${h}M0 ${h / 2}H${w}" stroke="#C8102E" stroke-width="${h * 0.2}"/>`;
}

const stripes = (colours: string[]) =>
  colours.map((c, i) => `<rect y="${(20 / colours.length) * i}" width="30" height="${20 / colours.length + 0.05}" fill="${c}"/>`).join("");

export const FLAG_ART: Record<string, string> = {
  "New Zealand": `<rect width="30" height="20" fill="#012169"/>${unionJack(15, 10)}` +
    star(22.5, 16, 1.5, "#C8102E", 5, "#fff") + star(19.5, 9, 1.3, "#C8102E", 5, "#fff") +
    star(25.8, 8, 1.3, "#C8102E", 5, "#fff") + star(22.5, 3.6, 1.2, "#C8102E", 5, "#fff"),
  Australia: `<rect width="30" height="20" fill="#012169"/>${unionJack(15, 10)}` +
    star(7.5, 15, 2.6, "#fff", 7) + star(22.5, 16.6, 1.3, "#fff", 7) + star(18.5, 9, 1.3, "#fff", 7) +
    star(22.5, 3.8, 1.3, "#fff", 7) + star(26.3, 7.6, 1.3, "#fff", 7) + star(24.4, 11, 0.7, "#fff"),
  "United Kingdom": unionJack(30, 20),
  "United States": stripes(Array.from({ length: 13 }, (_, i) => (i % 2 ? "#fff" : "#B22234"))) +
    `<rect width="12" height="10.8" fill="#3C3B6E"/>` +
    [2, 5, 8].flatMap((y) => [2, 5, 8, 10.5].map((x) => `<circle cx="${x}" cy="${y + 0.4}" r="0.55" fill="#fff"/>`)).join(""),
  Chile: `<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#D52B1E"/>` +
    `<rect width="10" height="10" fill="#0039A6"/>${star(5, 5, 2.6, "#fff")}`,
  "South Africa": `<rect width="30" height="10" fill="#E03C31"/><rect y="10" width="30" height="10" fill="#001489"/>` +
    `<polygon points="0,0 4.5,0 14.5,6.7 30,6.7 30,13.3 14.5,13.3 4.5,20 0,20" fill="#fff"/>` +
    `<polygon points="0,1.6 2.4,0 3.6,0 14,8 30,8 30,12 14,12 3.6,20 2.4,20 0,18.4" fill="#007749"/>` +
    `<polygon points="0,3.4 9.6,10 0,16.6" fill="#FFB612"/><polygon points="0,5 7.3,10 0,15" fill="#000"/>`,
  Brazil: `<rect width="30" height="20" fill="#009C3B"/><polygon points="15,2.2 27.6,10 15,17.8 2.4,10" fill="#FFDF00"/>` +
    `<circle cx="15" cy="10" r="4.6" fill="#002776"/><path d="M10.6 9 Q15 7.6 19.4 10.6" stroke="#fff" stroke-width="0.8" fill="none"/>`,
  Uruguay: stripes(Array.from({ length: 9 }, (_, i) => (i % 2 ? "#0038A8" : "#fff"))) +
    `<rect width="11" height="11.1" fill="#fff"/><circle cx="5.5" cy="5.5" r="3.4" fill="#FCD116"/><circle cx="5.5" cy="5.5" r="2" fill="#E8B800"/>`,
  Greece: stripes(Array.from({ length: 9 }, (_, i) => (i % 2 ? "#fff" : "#0D5EAF"))) +
    `<rect width="11.1" height="11.1" fill="#0D5EAF"/><path d="M5.55 0V11.1M0 5.55H11.1" stroke="#fff" stroke-width="2.2"/>`,
  Israel: `<rect width="30" height="20" fill="#fff"/><rect y="2" width="30" height="3" fill="#0038B8"/><rect y="15" width="30" height="3" fill="#0038B8"/>` +
    `<polygon points="15,6.4 18.1,11.8 11.9,11.8" fill="none" stroke="#0038B8" stroke-width="0.8"/>` +
    `<polygon points="15,13.6 18.1,8.2 11.9,8.2" fill="none" stroke="#0038B8" stroke-width="0.8"/>`,
  Japan: `<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#BC002D"/>`,
  Switzerland: `<rect width="30" height="20" fill="#D52B1E"/><path d="M15 4.5V15.5M9.5 10H20.5" stroke="#fff" stroke-width="3.4"/>`,
  Canada: `<rect width="30" height="20" fill="#fff"/><rect width="7.5" height="20" fill="#D52B1E"/><rect x="22.5" width="7.5" height="20" fill="#D52B1E"/>` +
    `<path d="M15 4 L16.2 6.4 L17.6 5.8 L17 9 L19.4 7.6 L19 9.4 L20.6 9.8 L18.6 11.6 L19 12.8 L15.4 12.2 L15.4 15.4 L14.6 15.4 L14.6 12.2 L11 12.8 L11.4 11.6 L9.4 9.8 L11 9.4 L10.6 7.6 L13 9 L12.4 5.8 L13.8 6.4 Z" fill="#D52B1E"/>`,
  Portugal: `<rect width="12" height="20" fill="#046A38"/><rect x="12" width="18" height="20" fill="#DA291C"/>` +
    `<circle cx="12" cy="10" r="4" fill="#FFE900"/><rect x="10.3" y="7.8" width="3.4" height="4.2" rx="0.8" fill="#DA291C" stroke="#fff" stroke-width="0.5"/>`,
  Argentina: stripes(["#74ACDF", "#fff", "#74ACDF"]) + `<circle cx="15" cy="10" r="2.2" fill="#F6B40E"/>`,
  Spain: `<rect width="30" height="20" fill="#AA151B"/><rect y="5" width="30" height="10" fill="#F1BF00"/><rect x="6.8" y="7.6" width="3.2" height="4.4" rx="0.6" fill="#AA151B"/>`,
  Lebanon: `<rect width="30" height="20" fill="#ED1C24"/><rect y="5" width="30" height="10" fill="#fff"/>` +
    `<polygon points="15,5.8 19.4,13.4 10.6,13.4" fill="#00A651"/><rect x="14.4" y="13" width="1.2" height="1.6" fill="#00A651"/>`,
  Georgia: `<rect width="30" height="20" fill="#fff"/><path d="M15 0V20M0 10H30" stroke="#E8112D" stroke-width="3.2"/>` +
    [[7, 4.6], [23, 4.6], [7, 15.4], [23, 15.4]].map(([x, y]) => `<path d="M${x} ${y - 1.8}V${y + 1.8}M${x - 1.8} ${y}H${x + 1.8}" stroke="#E8112D" stroke-width="1"/>`).join(""),
  Mexico: `<rect width="10" height="20" fill="#006847"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#CE1126"/>` +
    `<circle cx="15" cy="10" r="2.4" fill="#8C5A2B"/>`,
  Croatia: stripes(["#FF0000", "#fff", "#171796"]) +
    `<rect x="12.4" y="5" width="5.2" height="6.4" fill="#fff" stroke="#171796" stroke-width="0.4"/>` +
    [0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3].filter((c) => (r + c) % 2 === 0).map((c) => `<rect x="${12.4 + c * 1.3}" y="${5 + r * 1.6}" width="1.3" height="1.6" fill="#FF0000"/>`)).join(""),
  Slovenia: stripes(["#fff", "#005DA4", "#ED1C24"]) + `<path d="M7 4.6 H11.4 V8.6 Q9.2 11 7 8.6 Z" fill="#005DA4" stroke="#ED1C24" stroke-width="0.4"/>`,
  Moldova: `<rect width="10" height="20" fill="#0046AE"/><rect x="10" width="10" height="20" fill="#FFD200"/><rect x="20" width="10" height="20" fill="#CC092F"/>` +
    `<rect x="13.6" y="7.4" width="2.8" height="4.6" rx="0.6" fill="#8C5A2B"/>`,
  Turkey: `<rect width="30" height="20" fill="#E30A17"/><circle cx="11" cy="10" r="5" fill="#fff"/><circle cx="12.3" cy="10" r="4" fill="#E30A17"/>${star(17.2, 10, 2.2, "#fff")}`,
  Cyprus: `<rect width="30" height="20" fill="#fff"/><path d="M10 8 Q14 5.6 20 7.2 Q18.4 10.4 14 11 Q11.4 10.6 10 8 Z" fill="#D57800"/>` +
    `<path d="M11.6 14 Q15 15.6 18.4 14" stroke="#4E5B31" stroke-width="0.9" fill="none"/>`,
};

/** Some themes name the country in its own language. */
export const FLAG_ALIAS: Record<string, string> = {
  "ישראל": "Israel",
  "España": "Spain", Italia: "Italy", Deutschland: "Germany", USA: "United States", Brasil: "Brazil", Aotearoa: "New Zealand",
  Schweiz: "Switzerland", Hellas: "Greece", "México": "Mexico", Sakartvelo: "Georgia", Hrvatska: "Croatia", Slovenija: "Slovenia",
};
