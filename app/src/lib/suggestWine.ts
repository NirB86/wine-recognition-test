// "Help Corkino grow": a wine someone added that the list doesn't have, sent to us so it can be checked
// and added for everyone. Only the wine's own details: no notes, photos, ratings or who sent it.
// It goes the way feedback goes (the feedback table), and waits on the phone while offline.
import { sendFeedback } from "./sync";
import { currentLang } from "./i18n";
import type { StoredWine } from "./types";

export function suggestWine(w: StoredWine) {
  const facts = { name: w.name, producer: w.winery, colour: w.type, country: w.country, region: w.region, grapes: w.grapes };
  return sendFeedback({
    message: `New wine: ${JSON.stringify(facts)}`.slice(0, 2000),
    screen: "/add", lang: currentLang(), version: __BUILD__, device: "wine suggestion",
  });
}
