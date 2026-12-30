// "Help Corkino grow": a wine someone added that the list doesn't have, sent to us so it can be checked
// and added for everyone. Only the wine's own details: no notes, photos, ratings or who sent it.
// It goes the way feedback goes (the feedback table), and waits on the phone while offline.
import { sendFeedback, sendSuggestions, myId } from "./sync";
import { getPrefs, queueSuggestion } from "./community";
import { currentLang } from "./i18n";
import type { StoredWine } from "./types";

export async function suggestWine(w: StoredWine) {
  const facts = { name: w.name, producer: w.winery, colour: w.type, country: w.country, region: w.region, grapes: w.grapes };
  // Signed in with sharing on, the wine already joins the shared list with your synced wines. Otherwise
  // it goes in as a suggestion, straight into the list everyone searches.
  const signedIn = !!(await myId().catch(() => null));
  if (!(signedIn && (await getPrefs()).shareWines)) {
    await queueSuggestion({ name: w.name, winery: w.winery, country: w.country, region: w.region, type: w.type, grapes: w.grapes });
    await sendSuggestions().catch(() => {});
  }
  return sendFeedback({
    message: `New wine: ${JSON.stringify(facts)}`.slice(0, 2000),
    screen: "/add", lang: currentLang(), version: __BUILD__, device: "wine suggestion",
  });
}
