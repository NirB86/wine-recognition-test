// The same wine listed twice under different names: the second key → the one kept. Each pair was checked by
// hand (same winery, every word of both names accounted for, same colour); pairs a guess would merge wrongly
// are left apart (Assaf Shiraz Naaran is not Assaf Shiraz; Clos des Lambrays by Taupenot-Merme is its own wine).
// The kept wine is what search and scans show; its prices and kosher mark include the other's, and a wine
// saved under the other key still opens.
export const SAME_WINE: Record<string, string> = {
  // Supermarket entries (Hebrew names) and the wine list's own entry
  "x:498313747": "x:233034441", // לבן חצי יבש אשבל → Ashbel Semi Dry White
  "x:333688045": "x:309090298", // Carmel Moscato Selected → Selected Moscato
  "x:197295766": "x:340067992", // אקסלנס רוזה → Carmel Excellence Rosé
  "x:151091017": "x:734016933", // קינג דיוויד רוזה → Carmel King David Rosé
  "x:351131066": "x:247519000", // קדמון מתובל → Carmel Kadmon Spiced
  "x:189274815": "x:193981", // Golan Heights Gamla Sangiovese
  "x:663466137": "x:609759176", // Yarden T²
  "x:541604341": "x:683338102", // Yarden Malbec
  "x:60821381": "x:60010625", // Adir Winemaker Edition Petite Sirah
  "x:215469088": "x:118681586", // Recanati Marselan Reserve
  "x:320693445": "x:194354", // Flam Classico
  "x:177397855": "x:243295894", // Tzuba Cabernet Sauvignon
  "x:636384719": "x:751185067", // Lueria Cabernet Sauvignon
  "x:367979146": "x:751209614", // Pelter Sauvignon Blanc
  "x:539899529": "x:385121095", // Vitkin Carignan
  "x:399006587": "x:499042023", // Psagot Cabernet Sauvignon
  "x:202668479": "x:20950198", // Psagot Merlot
  "x:703173052": "x:715186215", // Psagot Chardonnay
  "x:233113915": "x:392365886", // Psagot Viognier
  "x:328773233": "x:198509", // יראון סירה הרי הגליל → Galil Mountain Yiron Syrah
  "x:347360344": "x:193658", // יראון יקב הרי הגליל → Galil Mountain Yiron
  // One wine under two company names
  "x:168486": "x:167496", // La Mascota Malbec: Bodegas Santa Ana → Mascota Vineyards (one group)
  "x:169005": "x:167497", // La Mascota Cabernet Sauvignon
  "x:170230": "x:168209", // La Mascota Chardonnay
  "x:160695": "x:155568", // Conde de Valdemar Reserva: Martinez Bujanda → Bodegas Valdemar (renamed)
  "x:132368": "x:111403", // Château Margaux Premier Grand Cru Classé: the merchant L. Rosenheim → Château Margaux
};
