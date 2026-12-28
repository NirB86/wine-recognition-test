// The grapes to offer as one-tap choices when adding a wine, by colour: the most common in the wine
// list for that colour (spelt as the list spells them), plus the grapes Israeli wineries use most.
// Any other grape can still be typed, with suggestions from the whole list.
export const GRAPE_CHOICES: Record<string, string[]> = {
  Red: ["Cabernet Sauvignon", "Merlot", "Syrah/Shiraz", "Pinot Noir", "Cabernet Franc", "Malbec", "Petit Verdot", "Carignan/Cariñena",
    "Grenache", "Tempranillo", "Sangiovese", "Petite Sirah", "Marselan", "Argaman", "Zinfandel", "Nebbiolo", "Carmenère", "Mourvedre"],
  White: ["Chardonnay", "Sauvignon Blanc", "Riesling", "Viognier", "Chenin Blanc", "Gewürztraminer", "Pinot Grigio", "Sémillon",
    "Roussanne", "Grenache Blanc", "Colombard", "Emerald Riesling", "Muscat/Moscato", "Albariño", "Grüner Veltliner", "Vermentino"],
  Rosé: ["Grenache", "Syrah/Shiraz", "Cinsault", "Cabernet Sauvignon", "Pinot Noir", "Merlot", "Cabernet Franc", "Tempranillo",
    "Mourvedre", "Barbera", "Carignan/Cariñena", "Sangiovese"],
  Sparkling: ["Chardonnay", "Pinot Noir", "Pinot Meunier", "Glera/Prosecco", "Muscat/Moscato", "Macabeo", "Xarel-lo", "Parellada",
    "Chenin Blanc", "Riesling", "Lambrusco", "Colombard"],
  Dessert: ["Muscat/Moscato", "Riesling", "Sémillon", "Gewürztraminer", "Sauvignon Blanc", "Chenin Blanc", "Furmint", "Pedro Ximenez",
    "Muscat of Alexandria", "Vidal Blanc", "Malvasia", "Cabernet Sauvignon"],
  "Dessert/Port": ["Touriga Nacional", "Touriga Franca", "Tinta Roriz", "Tinta Barroca", "Tinto Cão", "Syrah/Shiraz", "Cabernet Sauvignon",
    "Palomino", "Pedro Ximenez", "Grenache"],
};
/** The form's colours: an orange wine is made from white grapes; Fortified uses the port grapes. */
export const grapeChoices = (colour: string) =>
  GRAPE_CHOICES[colour === "Orange" ? "White" : colour === "Fortified" ? "Dessert/Port" : colour] ?? [];
