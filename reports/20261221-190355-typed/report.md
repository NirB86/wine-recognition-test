# Wine recognition test, 2026-12-21 19:07

- Dataset: `XWines_Full_100K_wines.csv` (100646 wines)
- Match threshold: score 80.0 (below it, the answer is "not found")

## Typed partial names

| Result | Queries |
| --- | --- |
| correct | 700/1014 (69%) |
| ambiguous | 303/1014 (30%) |
| wrong | 7/1014 (1%) |
| not found | 2/1014 (0%) |
| not found (expected) | 2/1014 (0%) |

Right wine in the top 5 suggestions: 883/1012 (87%).
Leave-one-out (right wine hidden, should say not found): 498/1012 (49%).

Leave-one-out matters most for full names: a partial query *should* keep suggesting other
wines when the right one is missing, but a full name should come back "not found".

| Query kind | Correct | In top 5 | Leave-one-out ok |
| --- | --- | --- | --- |
| hand-typed | 8/9 (89%) | 9/9 (100%) | 3/9 (33%) |
| typo | 1/1 (100%) | 1/1 (100%) | 0/1 (0%) |
| Hebrew | 1/1 (100%) | 1/1 (100%) | 0/1 (0%) |
| Hebrew transliteration | 0/1 (0%) | 0/1 (0%) | 1/1 (100%) |
| not in dataset | 2/2 (100%) | 0/2 (0%) | - |
| full name, no accents | 200/200 (100%) | 200/200 (100%) | 161/200 (80%) |
| wine name only | 115/200 (58%) | 148/200 (74%) | 81/200 (40%) |
| winery + unfinished word | 156/200 (78%) | 196/200 (98%) | 116/200 (58%) |
| rarest word only | 91/200 (46%) | 151/200 (76%) | 45/200 (22%) |
| typo in rarest word | 128/200 (64%) | 177/200 (88%) | 91/200 (46%) |

### Misses

| Query | Kind | Result | Expected | Got (score) | Rank |
| --- | --- | --- | --- | --- | --- |
| suduiraut sauternes | hand-typed | ambiguous | Château Suduiraut \| Sauternes (Premier Grand Cru Classé) | Château Suduiraut \| Castelnau de Suduiraut Sauternes (94.0) | 3 |
| גליל מאונטן ירון | Hebrew transliteration | not found | Galil Mountain Winery (יקב הרי גליל) \| Yiron | Galil Mountain Winery (יקב הרי גליל) \| Rosé (26.0) | - |
| 20 Years Old Tawny Porto | wine name only | ambiguous | Sandeman \| 20 Years Old Tawny Porto | Cálem \| Porto Tawny 20 Years Old (97.5) | 4 |
| sandeman year | winery + unfinished word | wrong | Sandeman \| 20 Years Old Tawny Porto | Sandeman \| Royal Esmeralda Fine Dry Amontillado Sherry 20 Year (88.3) | 2 |
| sandeman | rarest word only | ambiguous | Sandeman \| 20 Years Old Tawny Porto | Sandeman \| Rich Golden (90.0) | - |
| niepoort fabe | winery + unfinished word | ambiguous | Niepoort \| Douro Fabelhaft Branco | Niepoort \| Douro Fabelaktig Tinto (90.0) | 2 |
| pedras | rarest word only | ambiguous | Pedras do Monte \| Cabernet Sauvignon-Tinta Roriz | Pedras do Monte \| Castelão (90.0) | 3 |
| pedas monte | typo in rarest word | ambiguous | Pedras do Monte \| Cabernet Sauvignon-Tinta Roriz | Pedras do Monte \| Castelão (89.9) | 2 |
| Incognito | wine name only | ambiguous | Philipp Kuhn \| Incognito | Cortes de Cima \| Incógnito (90.0) | 2 |
| incognito | rarest word only | ambiguous | Philipp Kuhn \| Incognito | Cortes de Cima \| Incógnito (90.0) | 2 |
| anselmann | rarest word only | ambiguous | Anselmann \| Riesling Kabinett | Anselmann \| Merlot (92.5) | 5 |
| Grauburgunder Trocken | wine name only | ambiguous | Weingut Kilian Hunn \| Grauburgunder Trocken | Baden Trocken \| Grauburgunder Trocken (96.2) | - |
| hunn | rarest word only | ambiguous | Weingut Kilian Hunn \| Grauburgunder Trocken | Weingut Kilian Hunn \| Weissburgunder Trocken (88.0) | 2 |
| schwedhelm zellertal zell | winery + unfinished word | ambiguous | Schwedhelm Zellertal \| Zellertal Sauvignon Blanc | Schwedhelm Zellertal \| Zellertal Spätburgunder (94.7) | 3 |
| schwedhelm | rarest word only | ambiguous | Schwedhelm Zellertal \| Zellertal Sauvignon Blanc | Schwedhelm Zellertal \| Zellertal Riesling (88.8) | 4 |
| schwehelm zellertal | typo in rarest word | ambiguous | Schwedhelm Zellertal \| Zellertal Sauvignon Blanc | Schwedhelm Zellertal \| Zellertal Riesling (93.8) | 3 |
| hammel | rarest word only | ambiguous | Hammel & Cie \| Sophie Helene Petit Rosé | Hammel \| Sauvignon Blanc Trocken (88.8) | 5 |
| Rieslaner Auslese | wine name only | ambiguous | Dr. Von Bassermann-Jordan \| Rieslaner Auslese | Keller \| Rieslaner Auslese (95.0) | 4 |
| dr bassermann ries | winery + unfinished word | ambiguous | Dr. Von Bassermann-Jordan \| Rieslaner Auslese | Dr. Von Bassermann-Jordan \| Riesling Feinherb (92.1) | 3 |
| rieslaner | rarest word only | ambiguous | Dr. Von Bassermann-Jordan \| Rieslaner Auslese | Keller \| Rieslaner Auslese (90.0) | 5 |
| Weissburgunder Trocken | wine name only | ambiguous | Bernhard Siegel \| Weissburgunder Trocken | Kallfelz \| Weissburgunder Trocken (95.0) | - |
| siegel | rarest word only | ambiguous | Bernhard Siegel \| Weissburgunder Trocken | Bernhard Siegel \| Grauburgunder Trocken (88.8) | 2 |
| sieel bernhard | typo in rarest word | ambiguous | Bernhard Siegel \| Weissburgunder Trocken | Bernhard Siegel \| Grauburgunder Trocken (87.9) | 2 |
| Brauneberger Juffer Sonnenuhr Riesling Spätlese | wine name only | ambiguous | Schloss Lieser \| Brauneberger Juffer Sonnenuhr Riesling Spätlese | Fritz Haag \| Brauneberger Juffer Sonnenuhr Riesling Spätlese (95.7) | 2 |
| schloss lieser juff | winery + unfinished word | ambiguous | Schloss Lieser \| Brauneberger Juffer Sonnenuhr Riesling Spätlese | Schloss Lieser \| Juffer Riesling GG (92.2) | 5 |
| lieser | rarest word only | ambiguous | Schloss Lieser \| Brauneberger Juffer Sonnenuhr Riesling Spätlese | Schloss Lieser \| SL Riesling Trocken (88.0) | - |
| lieer schloss | typo in rarest word | ambiguous | Schloss Lieser \| Brauneberger Juffer Sonnenuhr Riesling Spätlese | Schloss Lieser \| SL Riesling Kabinett (86.1) | - |
| Trittenheimer Apotheke Alte Reben Riesling Trocken | wine name only | ambiguous | Anton Maringer \| Trittenheimer Apotheke Alte Reben Riesling Trocken | Grans-Fassian \| Trittenheimer Apotheke Alte Reben Riesling-Trocken (96.2) | 2 |
| anton maringer apot | winery + unfinished word | ambiguous | Anton Maringer \| Trittenheimer Apotheke Alte Reben Riesling Trocken | Anton Maringer \| Trittenheimer Apotheke Riesling Spätlese Trocken (89.8) | 2 |
| maringer | rarest word only | ambiguous | Anton Maringer \| Trittenheimer Apotheke Alte Reben Riesling Trocken | Hoffmann-Simon \| Maringer Honigberg Riesling Spätlese (87.5) | 3 |
| mariger anton | typo in rarest word | ambiguous | Anton Maringer \| Trittenheimer Apotheke Alte Reben Riesling Trocken | Anton Maringer \| Trittenheimer Apotheke Riesling Spätlese Trocken (86.1) | 2 |
| Vulkanfelsen Grauer Burgunder Trocken | wine name only | ambiguous | Jechtingen \| Vulkanfelsen Grauer Burgunder Trocken | Bischoffinger \| Vulkanfelsen Grauer Burgunder Trocken (97.0) | 2 |
| jechtingen vulk | winery + unfinished word | ambiguous | Jechtingen \| Vulkanfelsen Grauer Burgunder Trocken | Jechtingen \| Vulkanfelsen Spätburgunder Trocken (90.2) | 2 |
| jechtingen | rarest word only | ambiguous | Jechtingen \| Vulkanfelsen Grauer Burgunder Trocken | Jechtingen \| Gewürztraminer Kabinett (90.0) | 5 |
| jechtngen vulkanfelsen | typo in rarest word | ambiguous | Jechtingen \| Vulkanfelsen Grauer Burgunder Trocken | Jechtingen \| Vulkanfelsen Spätburgunder Trocken (89.9) | 2 |
| Grauburgunder Trocken | wine name only | ambiguous | Gemünden \| Grauburgunder Trocken | Baden Trocken \| Grauburgunder Trocken (96.2) | - |
| Spätburgunder Spatlese Trocken | wine name only | ambiguous | Lidl \| Spätburgunder Spatlese Trocken | Durbacher \| Spätburgunder Spätlese Trocken (96.2) | 2 |
| lidl | rarest word only | ambiguous | Lidl \| Spätburgunder Spatlese Trocken | Lidl \| Chablis (92.5) | - |
| lil spatburgunder | typo in rarest word | ambiguous | Lidl \| Spätburgunder Spatlese Trocken | Lidl \| Spätburgunder Halbtrocken (87.0) | 2 |
| Malbec | wine name only | ambiguous | Matayac \| Malbec | La Esquina \| Malbec (92.5) | - |
| Saint-Émilion Grand Cru (Premier Grand Cru Classé) | wine name only | ambiguous | Château Trotte Vieille \| Saint-Émilion Grand Cru (Premier Grand Cru Classé) | La Mondotte \| Saint-Emilion Grand Cru (Premier Grand Cru Classé) (98.3) | - |
| Côtes de Bordeaux | wine name only | ambiguous | Château Le Doyenné \| Côtes de Bordeaux | La Valette \| Côtes de Bordeaux (95.0) | - |
| Reserve Pinot Noir | wine name only | ambiguous | JP. Chenet \| Reserve Pinot Noir | Tripantu \| Reserve Pinot Noir (96.2) | 4 |
| jp chenet rese | winery + unfinished word | ambiguous | JP. Chenet \| Reserve Pinot Noir | JP. Chenet \| Réserve Chardonnay-Viognier (92.3) | 2 |
| chenet | rarest word only | ambiguous | JP. Chenet \| Reserve Pinot Noir | JP. Chenet \| Original Merlot (88.8) | - |
| cheet reserve | typo in rarest word | ambiguous | JP. Chenet \| Reserve Pinot Noir | JP. Chenet \| Réserve Chardonnay-Viognier (85.2) | 2 |
| canard | rarest word only | ambiguous | Canard-Duchêne \| Authentic Brut Champagne | Canard-Duchêne \| Brut Millésime Champagne (88.0) | 2 |
| canrd duchene | typo in rarest word | ambiguous | Canard-Duchêne \| Authentic Brut Champagne | Canard-Duchêne \| Brut Millésime Champagne (86.8) | 2 |
| domaine jean blan | winery + unfinished word | ambiguous | Domaine Jean-Louis Chave \| Selection Hermitage Blanche | Domaine Jean Teiller \| Menetou-Salon Blanc (90.1) | - |
| chave | rarest word only | ambiguous | Domaine Jean-Louis Chave \| Selection Hermitage Blanche | Caves Primavera \| Chave de Oiro (92.5) | - |
| chve domaine | typo in rarest word | ambiguous | Domaine Jean-Louis Chave \| Selection Hermitage Blanche | Domaine Jean-Louis Chave \| L'Hermitage (83.8) | - |
| ortas cave vigu | winery + unfinished word | ambiguous | Ortas-Cave de Rasteau \| Les Viguiers Côtes du Rhône Rouge | Ortas-Cave de Rasteau \| Les Viguiers Côtes du Rhône Rosé (89.5) | 2 |
| viguiers | rarest word only | ambiguous | Ortas-Cave de Rasteau \| Les Viguiers Côtes du Rhône Rouge | Ortas-Cave de Rasteau \| Les Viguiers Côtes-du-Rhône Blanc (87.1) | 2 |
| Pauillac | wine name only | ambiguous | Château Haut-Bages Averous \| Pauillac | Château Pauillac \| Pauillac (95.0) | - |
| chateau haut paui | winery + unfinished word | ambiguous | Château Haut-Bages Averous \| Pauillac | Château Haut-Milon \| Pauillac (93.9) | 5 |
| Bienvenues-Bâtard-Montrachet Grand Cru | wine name only | ambiguous | Domaine Leflaive \| Bienvenues-Bâtard-Montrachet Grand Cru | Domaine Faiveley \| Bienvenues-Bâtard-Montrachet Grand Cru (95.7) | - |
| bienvenues | rarest word only | ambiguous | Domaine Leflaive \| Bienvenues-Bâtard-Montrachet Grand Cru | Etienne Sauzet \| Bienvenues-Bâtard-Montrachet Grand Cru (87.1) | 5 |
| Gigondas | wine name only | ambiguous | Terme \| Gigondas | Piaugier \| Gigondas (92.5) | 3 |
| marchais | rarest word only | ambiguous | Domaine Faiveley \| Gevrey-Chambertin Les Marchais | Denis Marchais \| Colombard-Chardonnay (88.8) | 2 |
| buzet | rarest word only | ambiguous | Les Vignerons de Buzet \| Tradition Rouge | Les Vignerons de Buzet \| Domaine de Brazalem (88.8) | 4 |
| buet vignerons | typo in rarest word | ambiguous | Les Vignerons de Buzet \| Tradition Rouge | Les Vignerons de Buzet \| Merlot-Cabernet (86.5) | 5 |
| Médoc | wine name only | ambiguous | Château Segue Longue Monnier \| Médoc | Lidl \| Médoc (92.5) | - |
| segue | rarest word only | ambiguous | Château Segue Longue Monnier \| Médoc | Château Pique-Segue \| Bergerac Rouge (88.0) | 2 |
| seue chateau | typo in rarest word | ambiguous | Château Segue Longue Monnier \| Médoc | Château Pique-Segue \| Bergerac Rouge (83.8) | 2 |
| Clos Saint-Denis Grand Cru | wine name only | ambiguous | Domaine Dujac \| Clos Saint-Denis Grand Cru | Nicolas Potel \| Clos Saint-Denis Grand Cru (95.7) | - |
| domaine dujac deni | winery + unfinished word | ambiguous | Domaine Dujac \| Clos Saint-Denis Grand Cru | Domaine Dujac \| Morey-Saint-Denis (92.0) | 3 |
| dujac | rarest word only | ambiguous | Domaine Dujac \| Clos Saint-Denis Grand Cru | Domaine Dujac \| Chambolle-Musigny (88.8) | - |
| duac domaine | typo in rarest word | ambiguous | Domaine Dujac \| Clos Saint-Denis Grand Cru | Domaine Santa Duc \| Gigondas (85.8) | - |
| dessus | rarest word only | ambiguous | Michel Bouzereau \| Meursault-Charmes 1er Cru 'Les Charmes Dessus' | Doudet Naudin \| Dessus les Vermots Savigny-lès-Beaune (87.5) | - |
| pommery roya | winery + unfinished word | ambiguous | Pommery \| Royal Brut Rosé Champagne | Pommery \| Royal Brut Champagne (90.2) | 2 |
| pommery | rarest word only | ambiguous | Pommery \| Royal Brut Rosé Champagne | Pommery \| Brut Silver Champagne (88.8) | - |
| pomery royal | typo in rarest word | ambiguous | Pommery \| Royal Brut Rosé Champagne | Pommery \| Royal Brut Champagne (88.6) | 2 |
| Bourgogne Chardonnay | wine name only | ambiguous | Cave d'Aze \| Bourgogne Chardonnay | Blason de Bourgogne \| Bourgogne Chardonnay (96.2) | - |
| cave aze bour | winery + unfinished word | ambiguous | Cave d'Aze \| Bourgogne Chardonnay | Cave d'Aze \| Bourgogne Aligoté (94.4) | 3 |
| cave | rarest word only | ambiguous | Cave d'Aze \| Bourgogne Chardonnay | La Cave \| Pinotage (92.5) | - |
| cae bourgogne | typo in rarest word | ambiguous | Cave d'Aze \| Bourgogne Chardonnay | Cave d'Aze \| Bourgogne Rouge (84.0) | 3 |
| Chassagne-Montrachet | wine name only | ambiguous | Jean Bouchard \| Chassagne-Montrachet | Château de Puligny Montrachet \| Chassagne-Montrachet (94.0) | - |
| bouchard | rarest word only | ambiguous | Jean Bouchard \| Chassagne-Montrachet | Jean Bouchard \| Meursault (90.0) | - |
| boucard jean | typo in rarest word | ambiguous | Jean Bouchard \| Chassagne-Montrachet | Jean Bouchard \| Meursault (91.1) | - |
| Charmes-Chambertin Grand Cru | wine name only | ambiguous | Claude Dugat \| Charmes-Chambertin Grand Cru | Chanson \| Charmes-Chambertin Grand Cru (97.0) | 3 |
| dugat | rarest word only | ambiguous | Claude Dugat \| Charmes-Chambertin Grand Cru | Dugat-Py \| Bourgogne (90.0) | - |
| duat claude | typo in rarest word | ambiguous | Claude Dugat \| Charmes-Chambertin Grand Cru | Claude Dugat \| Bourgogne (89.1) | 5 |
| sichel | rarest word only | ambiguous | Sichel \| Hommage Côtes du Rhône | Sichel \| Margaux (92.5) | - |
| Pinot Blanc | wine name only | ambiguous | Cave du Roi Dagobert \| Pinot Blanc | Rietburg \| Pinot Blanc (95.0) | - |
| dagobert | rarest word only | ambiguous | Cave du Roi Dagobert \| Pinot Blanc | Cave du Roi Dagobert \| Riesling (88.8) | 4 |
| dagoert cave | typo in rarest word | ambiguous | Cave du Roi Dagobert \| Pinot Blanc | Cave du Roi Dagobert \| Riesling (88.7) | 4 |
| lorenzon | rarest word only | ambiguous | Lorenzon \| Mercurey 1er Cru 'Champs Martin' Blanc | Lorenzon \| Pièce 13 (90.0) | 5 |
| lorezon mercurey | typo in rarest word | ambiguous | Lorenzon \| Mercurey 1er Cru 'Champs Martin' Blanc | Lorenzon \| Piece 15 Blanc Mercurey (87.5) | 3 |
| chien | rarest word only | ambiguous | Alpha Loire \| Enclos du Petit Chien Rouge | Sine Qua Non \| Entre Chien et Loup (87.5) | 2 |
| sauvion | rarest word only | ambiguous | Sauvion \| Crémant de Loire Brut Blanc | Sauvion \| Les Rafelières Sauvignon (95.0) | - |
| oliviers | rarest word only | ambiguous | Lorgeril \| La Combe des Oliviers Corbières Rouge | Les Oliviers \| Merlot-Mourvedre (90.0) | 5 |
| mouleyre | rarest word only | ambiguous | Château Vieux Mouleyre \| Le Petit Âne Fronsac | Château Haut-Mouleyre \| Bordeaux (88.8) | 3 |
| moulyre chateau | typo in rarest word | ambiguous | Château Vieux Mouleyre \| Le Petit Âne Fronsac | Château Haut-Mouleyre \| Bordeaux (88.2) | 3 |
| Beaujolais-Villages | wine name only | ambiguous | Albert Bichot \| Beaujolais-Villages | Le Grappin \| Beaujolais-Villages (95.0) | 4 |
| albert bichot beau | winery + unfinished word | ambiguous | Albert Bichot \| Beaujolais-Villages | Albert Bichot \| Beaujolais (98.4) | 2 |
| bichot | rarest word only | ambiguous | Albert Bichot \| Beaujolais-Villages | Albert Bichot \| Chablis (90.0) | - |
| bicot albert | typo in rarest word | ambiguous | Albert Bichot \| Beaujolais-Villages | Albert Bichot \| Chablis (90.1) | - |
| Gevrey-Chambertin 1er Cru 'Aux Combottes' | wine name only | ambiguous | Domaine des Beaumont \| Gevrey-Chambertin 1er Cru 'Aux Combottes' | Domaine Dujac \| Gevrey Chambertin 1er Cru 'Aux Combottes' (96.3) | 2 |
| combottes | rarest word only | ambiguous | Domaine des Beaumont \| Gevrey-Chambertin 1er Cru 'Aux Combottes' | Pascal Clément \| Pernand Vergelesses 'Les Combottes' (88.0) | - |
| combttes domaine | typo in rarest word | ambiguous | Domaine des Beaumont \| Gevrey-Chambertin 1er Cru 'Aux Combottes' | Domaine Delarche \| Pernand-Vergelesses 'Les Combottes' (87.2) | - |
| pieces | rarest word only | ambiguous | Berticot \| La Cuvée Sans Nom Pièces Nobles | Domaine de l'R \| Le Canal des Grands Pièces (88.0) | 2 |
| Meursault-Genevrières Premier Cru | wine name only | ambiguous | Michel Pont \| Meursault-Genevrières Premier Cru | Moillard-Grivot \| Meursault Premier Cru 'Les Genevrières' (95.0) | 3 |
| pont | rarest word only | ambiguous | Michel Pont \| Meursault-Genevrières Premier Cru | Château Pey de Pont \| Médoc (88.8) | - |
| Cuvée Prestige Brut Rosé | wine name only | ambiguous | Henri Abelé \| Cuvée Prestige Brut Rosé | De Vilmont \| Cuvée Prestige Brut Rosé Champagne (95.0) | 2 |
| abele | rarest word only | ambiguous | Henri Abelé \| Cuvée Prestige Brut Rosé | Henri Abelé \| Brut Rosé Champagne (88.0) | 2 |
| able henri | typo in rarest word | ambiguous | Henri Abelé \| Cuvée Prestige Brut Rosé | Henri Abelé \| Brut Rosé Champagne (85.3) | 2 |
| jacquinot fils priv | winery + unfinished word | ambiguous | Jacquinot & Fils \| Private Cuvée Brut Nature Champagne | Jacquinot & Fils \| Private Cuvée Brut Champagne (90.7) | 2 |
| jacquinot | rarest word only | ambiguous | Jacquinot & Fils \| Private Cuvée Brut Nature Champagne | Jacquinot & Fils \| Private Cuvée Brut Champagne (87.5) | 2 |
| jacqinot fils | typo in rarest word | ambiguous | Jacquinot & Fils \| Private Cuvée Brut Nature Champagne | Jacquinot & Fils \| Private Cuvée Brut Champagne (86.5) | 2 |
| romanet | rarest word only | ambiguous | Vicomte Bernard de Romanet \| Comte de Bailly Cuvée Prestige Blanc de Blancs | Vicomte Bernard de Romanet \| Rosé d'Anjou (88.0) | 4 |
| romnet vicomte | typo in rarest word | ambiguous | Vicomte Bernard de Romanet \| Comte de Bailly Cuvée Prestige Blanc de Blancs | Vicomte Bernard de Romanet \| Rosé d'Anjou (87.4) | 3 |
| Syrah-Grenache Rosé | wine name only | ambiguous | Rutger Angelique \| Syrah-Grenache Rosé | La Châsse \| Syrah-Grenache Rosé (96.2) | - |
| corier chateau | typo in rarest word | ambiguous | Château La Plante \| Le Grand Cormier Montagne-Saint-Émilion | Cordier \| Château Puy Laborde Bordeaux Supérieur (85.0) | 4 |
| morgon | rarest word only | ambiguous | Louis Latour \| Morgon Les Charmes | Chanson \| Morgon (92.5) | - |
| Toscana | wine name only | ambiguous | Caiarossa \| Toscana | Monteverro \| Toscana (92.5) | - |
| Etna Rosso | wine name only | ambiguous | Nicosia \| Etna Rosso | Graci \| Etna Rosso (95.0) | - |
| refrontolo | rarest word only | ambiguous | Astoria \| Prosecco Valdobbiadene Superiore Brut Millesimato Rive di Refrontolo Casa Vittorino | Andreola \| Col del Forno Rive di Refrontolo Valdobbiadene (87.5) | 5 |
| Nero d'Avola | wine name only | ambiguous | Il Gaggio \| Nero d'Avola | Bella Tavola \| Nero d'Avola (96.2) | - |
| gaggio | rarest word only | ambiguous | Il Gaggio \| Nero d'Avola | Il Gaggio \| Barbera (90.0) | 3 |
| tor masi | typo in rarest word | wrong | Masi \| Toar Rosso Veronese | Masi \| Campolongo di Torbe Amarone della Valpolicella Classico (87.8) | 2 |
| Red Label | wine name only | ambiguous | I Balzini \| Red Label | Grou \| Red Label (95.0) | 4 |
| Prosecco Treviso | wine name only | ambiguous | Cornaro \| Prosecco Treviso | Tallero \| Prosecco Treviso (95.0) | - |
| cornaro | rarest word only | ambiguous | Cornaro \| Prosecco Treviso | Cornaro \| Montepulciano d'Abruzzo (90.0) | 2 |
| agriverde rise | winery + unfinished word | ambiguous | Agriverde \| Riseis Pecorino | Agriverde \| Riseis Passerina (92.8) | 2 |
| Friulano | wine name only | ambiguous | Petrussa \| Friulano | Puiatti \| Friulano (92.5) | 2 |
| Barolo Sorì | wine name only | ambiguous | Cascina Boschetti Gomba \| Barolo Sorì | Soria \| Barolo (97.4) | 4 |
| gomba | rarest word only | ambiguous | Cascina Boschetti Gomba \| Barolo Sorì | Cascina Boschetti Gomba \| Barolo (88.8) | 3 |
| goba cascina | typo in rarest word | ambiguous | Cascina Boschetti Gomba \| Barolo Sorì | Cascina Boschetti Gomba \| Barolo (86.6) | 5 |
| giaretta quad | winery + unfinished word | ambiguous | La Giaretta \| I Quadretti Valpolicella Ripasso Classico Superiore | La Giaretta \| I Quadretti Amarone della Valpolicella Classico (87.6) | 2 |
| quadretti | rarest word only | ambiguous | La Giaretta \| I Quadretti Valpolicella Ripasso Classico Superiore | La Giaretta \| I Quadretti Amarone della Valpolicella Classico (87.5) | 2 |
| quadetti giaretta | typo in rarest word | ambiguous | La Giaretta \| I Quadretti Valpolicella Ripasso Classico Superiore | La Giaretta \| I Quadretti Amarone della Valpolicella Classico (87.2) | 2 |
| Valpolicella Classico Superiore | wine name only | ambiguous | Campagnola \| Valpolicella Classico Superiore | Farina \| Valpolicella Classico Superiore (96.2) | 5 |
| campagnola valp | winery + unfinished word | ambiguous | Campagnola \| Valpolicella Classico Superiore | Campagnola \| Valpolicella Classico (92.5) | 3 |
| campagnola | rarest word only | ambiguous | Campagnola \| Valpolicella Classico Superiore | Campagnola \| Lugana (92.5) | - |
| campanola valpolicella | typo in rarest word | ambiguous | Campagnola \| Valpolicella Classico Superiore | Campagnola \| Valpolicella Classico (91.9) | 3 |
| Lambrusco dell'Emilia Bianco | wine name only | ambiguous | Ca'di Valle \| Lambrusco dell'Emilia Bianco | Festante \| Dell Emilia Bianco Lambrusco (97.0) | - |
| emilia | rarest word only | ambiguous | Ca'di Valle \| Lambrusco dell'Emilia Bianco | Emiliana \| Santa Emiliana Merlot (90.8) | - |
| Traminer | wine name only | ambiguous | Borgo Delle Oche \| Traminer | Pentagram \| Traminer (92.5) | - |
| Merlot delle Venezie | wine name only | ambiguous | Folonari \| Merlot delle Venezie | Valmarone \| Merlot delle Venezie (96.2) | 3 |
| folonari | rarest word only | ambiguous | Folonari \| Merlot delle Venezie | Folonari \| Valpolicella (92.5) | - |
| pancazi marchesi | typo in rarest word | ambiguous | Marchesi Pancrazi \| S. Donato | Marchesi Pancrazi \| Casaglia Colorino (89.1) | 2 |
| Prosecco Brut | wine name only | ambiguous | Dellatorri \| Prosecco Brut | Salton \| Brut Prosecco (95.0) | - |
| dellatorri | rarest word only | ambiguous | Dellatorri \| Prosecco Brut | Dellatorri \| Chianti (92.5) | 2 |
| albino rocca bric | winery + unfinished word | ambiguous | Albino Rocca \| Barbaresco Vigneto Brich Ronchi Riserva | Albino Rocca \| Barbaresco Vigneto Brich Ronchi (91.0) | 2 |
| brich | rarest word only | ambiguous | Albino Rocca \| Barbaresco Vigneto Brich Ronchi Riserva | Albino Rocca \| Barbaresco Vigneto Brich Ronchi (87.5) | 2 |
| brch albino | typo in rarest word | ambiguous | Albino Rocca \| Barbaresco Vigneto Brich Ronchi Riserva | Albino Rocca \| Barbaresco Vigneto Brich Ronchi (84.4) | 2 |
| mionetto dolc | winery + unfinished word | ambiguous | Mionetto \| Prestige Collection Moscato Dolce | Mionetto \| Vivo Dolce (92.7) | 3 |
| mionetto | rarest word only | ambiguous | Mionetto \| Prestige Collection Moscato Dolce | Mionetto \| Cartizze (92.5) | - |
| Toscana Rosso | wine name only | ambiguous | La Sassaia \| Toscana Rosso | Tomaiolo \| Toscana Rosso (95.0) | 4 |
| sassaia | rarest word only | ambiguous | La Sassaia \| Toscana Rosso | Sassaia \| Barolo (92.5) | 3 |
| Moscato Spumante Dolce | wine name only | ambiguous | Annalisa \| Moscato Spumante Dolce | Giacobazzi \| Moscato Spumante Dolce (96.2) | 2 |
| fasoli gino pozz | winery + unfinished word | ambiguous | Fasoli Gino \| La Corte del Pozzo Bardolino Chiaretto | Fasoli Gino \| La Corte del Pozzo Bardolino (92.3) | 2 |
| fasoli | rarest word only | ambiguous | Fasoli Gino \| La Corte del Pozzo Bardolino Chiaretto | Fasoli Gino \| San Zeno (90.0) | - |
| fasli gino | typo in rarest word | ambiguous | Fasoli Gino \| La Corte del Pozzo Bardolino Chiaretto | Fasoli Gino \| San Zeno (90.5) | - |
| pasqua vigneti coll | winery + unfinished word | ambiguous | Pasqua Vigneti e Cantine \| Le Collezioni Pinot Grigio Valdadige | Pasqua Vigneti e Cantine \| Le Collezioni Chardonnay (92.2) | - |
| collezioni | rarest word only | ambiguous | Pasqua Vigneti e Cantine \| Le Collezioni Pinot Grigio Valdadige | Pasqua Vigneti e Cantine \| Le Collezioni Bardolino (88.0) | - |
| colleioni pasqua | typo in rarest word | ambiguous | Pasqua Vigneti e Cantine \| Le Collezioni Pinot Grigio Valdadige | Pasqua Vigneti e Cantine \| Le Collezioni Chardonnay (88.3) | - |
| rica toscana | typo in rarest word | wrong | Ricca \| Toscana Vermentino | Ricasoli \| Toscana Rosso (92.2) | 4 |
| Grillo | wine name only | ambiguous | Cantina Colomba Bianca \| Grillo | Barraco \| Grillo (92.5) | - |
| Pinot Bianco | wine name only | ambiguous | Bricchetto \| Pinot Bianco | De Tarczal \| Pinot Bianco (95.0) | - |
| Cabernet Sauvignon-Merlot | wine name only | ambiguous | 6 Sei Corone \| Cabernet Sauvignon-Merlot | RAR \| Cabernet Sauvignon-Merlot (96.3) | - |
| corone | rarest word only | ambiguous | 6 Sei Corone \| Cabernet Sauvignon-Merlot | Colonnella \| Le Corone Cerasuolo d'Abruzzo (88.8) | 4 |
| corne cabernet | typo in rarest word | wrong | 6 Sei Corone \| Cabernet Sauvignon-Merlot | Cornellana \| Cabernet Sauvignon (91.9) | - |
| canti trev | winery + unfinished word | ambiguous | Canti \| Prosecco Marca Trevigiana | Cantina Trevigiana \| Prosecco Treviso (92.0) | 3 |
| trevigiana | rarest word only | ambiguous | Canti \| Prosecco Marca Trevigiana | Cantina Trevigiana \| Verduzzo (90.0) | 3 |
| treviiana canti | typo in rarest word | ambiguous | Canti \| Prosecco Marca Trevigiana | Cantina Trevigiana \| Verduzzo (90.6) | 2 |
| Barbaresco | wine name only | ambiguous | Tre Donne \| Barbaresco | Produttori del Barbaresco \| Barbaresco (95.0) | - |
| donne | rarest word only | ambiguous | Tre Donne \| Barbaresco | Dieu Donné \| Merlot (90.0) | 4 |
| Cortese dell’Alto Monferrato | wine name only | ambiguous | La Torre di Castel Rocchero \| Cortese dell’Alto Monferrato | Poggio \| Cortese dell'Alto Monferrato (97.0) | - |
| castro ventosa valt | winery + unfinished word | ambiguous | Castro Ventosa \| El Castro de Valtuille Mencía Joven | Castro Ventosa \| El Castro de Valtuille (95.3) | - |
| ventosa | rarest word only | ambiguous | Castro Ventosa \| El Castro de Valtuille Mencía Joven | Castro Ventosa \| Mencía (90.0) | - |
| venosa castro | typo in rarest word | ambiguous | Castro Ventosa \| El Castro de Valtuille Mencía Joven | Castro Ventosa \| Mencía (91.6) | 5 |
| Tempranillo | wine name only | ambiguous | Gran Cerdo \| Tempranillo | De Krans \| Tempranillo (92.5) | - |
| cedo gran | typo in rarest word | ambiguous | Gran Cerdo \| Tempranillo | Gran Cerdo \| Blanco (88.5) | - |
| Tempranillo | wine name only | ambiguous | Crin Roja \| Tempranillo | De Krans \| Tempranillo (92.5) | - |
| Tinto | wine name only | ambiguous | Filón Real \| Tinto | Tinta Tinto \| Syrah (95.0) | - |
| filon | rarest word only | ambiguous | Filón Real \| Tinto | Bodegas Recuero \| Filón (90.0) | 2 |
| bodegas aragonesas haya | winery + unfinished word | ambiguous | Bodegas Aragonesas \| Coto de Hayas Garnacha-Syrah | Bodegas Aragonesas \| Coto De Hayas Mistela (92.1) | - |
| hayas | rarest word only | ambiguous | Bodegas Aragonesas \| Coto de Hayas Garnacha-Syrah | Bodegas Aragonesas \| Coto de Hayas Reserva (88.0) | - |
| haas bodegas | typo in rarest word | ambiguous | Bodegas Aragonesas \| Coto de Hayas Garnacha-Syrah | Bodegas Aragonesas \| Coto De Hayas Mistela (85.1) | - |
| protos | rarest word only | ambiguous | Protos \| Verdejo Fermentado en Barrica | Protos \| Verdejo (92.5) | - |
| proos verdejo | typo in rarest word | ambiguous | Protos \| Verdejo Fermentado en Barrica | Protos \| Verdejo (95.0) | 2 |
| Do Gran Reserva | wine name only | ambiguous | Jané Ventura \| Do Gran Reserva | Peculiare \| Gran Reserva Ancelota (92.5) | - |
| jane | rarest word only | ambiguous | Jané Ventura \| Do Gran Reserva | Jane et Sylvain \| Gevrey-Chambertin (88.8) | 3 |
| jae ventura | typo in rarest word | ambiguous | Jané Ventura \| Do Gran Reserva | Jané Ventura \| Rosat Selecció (85.6) | 2 |
| castillo perelada jard | winery + unfinished word | ambiguous | Castillo Perelada \| Empordà Jardins Rosé | Castillo Perelada \| Empordà Jardins Blanc (92.2) | 3 |
| jardins | rarest word only | ambiguous | Castillo Perelada \| Empordà Jardins Rosé | Château Bouscassé \| Les Jardins (90.0) | 3 |
| jarins castillo | typo in rarest word | ambiguous | Castillo Perelada \| Empordà Jardins Rosé | Castillo Perelada \| Empordà Jardins Blanc (86.8) | 3 |
| prudencio | rarest word only | ambiguous | Bodegas y Viñedos U.V.R \| Monasterio de San Prudencio Viura | Bodegas y Viñedos U.V.R \| Monasterio de San Prudencio Tempranillo (86.9) | 2 |
| Sparkling Brut Rosé | wine name only | ambiguous | Finca el Rejoneo \| Sparkling Brut Rosé | Mateus \| Sparkling Brut Rosé (96.2) | 3 |
| rejoneo | rarest word only | ambiguous | Finca el Rejoneo \| Sparkling Brut Rosé | Finca el Rejoneo \| Tempranillo (88.8) | 3 |
| rejneo finca | typo in rarest word | ambiguous | Finca el Rejoneo \| Sparkling Brut Rosé | Finca el Rejoneo \| Tempranillo (88.1) | 3 |
| castillo monjardin cara | winery + unfinished word | ambiguous | Castillo de Monjardin \| Finca Los Carasoles Selección Especial Reserva | Castillo de Monjardin \| Finca Los Carasoles Reserva (90.9) | 2 |
| carasoles | rarest word only | ambiguous | Castillo de Monjardin \| Finca Los Carasoles Selección Especial Reserva | Castillo de Monjardin \| Finca Los Carasoles Reserva (87.5) | 2 |
| caraoles castillo | typo in rarest word | ambiguous | Castillo de Monjardin \| Finca Los Carasoles Selección Especial Reserva | Castillo de Monjardin \| Finca Los Carasoles Reserva (86.8) | 2 |
| Blanco | wine name only | ambiguous | Mindiarte \| Blanco | Izadi \| Blanco (92.5) | - |
| moreno | rarest word only | ambiguous | David Moreno \| Crianza Selección de la Familia | La Purisima \| El Moreno (90.0) | 2 |
| Reserva Privada Carmenere | wine name only | ambiguous | Aromo \| Reserva Privada Carmenere | Aetos \| Reserva Privada Carmenere (96.3) | 3 |
| aromo priv | winery + unfinished word | ambiguous | Aromo \| Reserva Privada Carmenere | Aromo \| Malbec Private Reserve (90.1) | 4 |
| aromo | rarest word only | ambiguous | Aromo \| Reserva Privada Carmenere | Aromo \| Carmenère (92.5) | - |
| armo reserva | typo in rarest word | wrong | Aromo \| Reserva Privada Carmenere | Viña Tridado \| Armónico Gran Reserva Garnacha-Merlot (86.1) | 2 |
| vistamar sepi | winery + unfinished word | ambiguous | Vistamar \| Sepia Cabernet Sauvignon Reserva | Vistamar \| Sepia Malbec Reserva (90.1) | 3 |
| sepia | rarest word only | ambiguous | Vistamar \| Sepia Cabernet Sauvignon Reserva | Vistamar \| Sepia Malbec Reserva (88.8) | 3 |
| seia vistamar | typo in rarest word | ambiguous | Vistamar \| Sepia Cabernet Sauvignon Reserva | Vistamar \| Sepia Malbec Reserva (87.2) | 3 |
| oveja negra wine | winery + unfinished word | ambiguous | Oveja Negra \| Malbec-Petit Verdot Winemaker's Selection | Oveja Negra \| Cabernet Sauvignon-Carmenère Winemaker's Selection (89.5) | 2 |
| oveja | rarest word only | ambiguous | Oveja Negra \| Malbec-Petit Verdot Winemaker's Selection | Oveja Negra \| Tempranillo-Touriga (88.8) | - |
| ovja negra | typo in rarest word | ambiguous | Oveja Negra \| Malbec-Petit Verdot Winemaker's Selection | Oveja Negra \| Tempranillo-Touriga (86.6) | - |
| Shiraz-Cabernet Sauvignon Rosé | wine name only | ambiguous | Luis Felipe Edwards \| Shiraz-Cabernet Sauvignon Rosé | Claro \| Shiraz-Cabernet Sauvignon Rosé (97.0) | - |
| luis felipe shir | winery + unfinished word | ambiguous | Luis Felipe Edwards \| Shiraz-Cabernet Sauvignon Rosé | Luis Felipe Edwards \| Shiraz (94.4) | 3 |
| felipe | rarest word only | ambiguous | Luis Felipe Edwards \| Shiraz-Cabernet Sauvignon Rosé | San Felipe \| Malbec-Merlot (90.0) | - |
| felpe luis | typo in rarest word | ambiguous | Luis Felipe Edwards \| Shiraz-Cabernet Sauvignon Rosé | Luis Felipe Edwards \| Chardonnay (87.7) | - |
| Reserva Chardonnay | wine name only | ambiguous | Sol de Chile \| Reserva Chardonnay | Santa Carolina \| Reserva Chardonnay (95.0) | - |
| sol chile rese | winery + unfinished word | ambiguous | Sol de Chile \| Reserva Chardonnay | Sol de Chile \| Reserva Malbec (94.3) | 5 |
| chile | rarest word only | ambiguous | Sol de Chile \| Reserva Chardonnay | Latitude Chile \| Merlot (90.0) | - |
| chle reserva | typo in rarest word | ambiguous | Sol de Chile \| Reserva Chardonnay | Tierras de Chile \| Reserva Carmenere (85.4) | - |
| kenos | rarest word only | ambiguous | Kenos \| Assemblage Limited Edition | Kenos \| Garnacha Rosé (90.0) | 2 |
| Gran Malbec | wine name only | ambiguous | Riglos \| Gran Malbec | Gran Lomo \| Malbec (95.0) | 2 |
| Malbec | wine name only | ambiguous | Estancia Mendoza \| Malbec | La Esquina \| Malbec (92.5) | - |
| estancia | rarest word only | ambiguous | Estancia Mendoza \| Malbec | Estancia \| Merlot (92.5) | 4 |
| Gran Terroir Pinot Noir | wine name only | ambiguous | Zorzal \| Gran Terroir Pinot Noir | Agustinos \| Gran Terroir Pinot Noir (97.0) | 2 |
| zorzal terr | winery + unfinished word | ambiguous | Zorzal \| Gran Terroir Pinot Noir | Zorzal \| Terroir Único Malbec (90.2) | 5 |
| zorzal | rarest word only | ambiguous | Zorzal \| Gran Terroir Pinot Noir | Viña Zorzal \| Garnacha (90.0) | - |
| zoral gran | typo in rarest word | ambiguous | Zorzal \| Gran Terroir Pinot Noir | Zorzal \| Gran Terroir Malbec (87.1) | 2 |
| Malbec Rosé | wine name only | ambiguous | Kaiken \| Malbec Rosé | Tapiz \| Malbec Rosé (95.0) | - |
| kaiken malb | winery + unfinished word | ambiguous | Kaiken \| Malbec Rosé | Kaiken \| Malbec (97.6) | 5 |
| kaiken | rarest word only | ambiguous | Kaiken \| Malbec Rosé | Kaiken \| Malbec (92.5) | - |
| kaien malbec | typo in rarest word | ambiguous | Kaiken \| Malbec Rosé | Kaiken \| Malbec (94.5) | 5 |
| dante robino nove | winery + unfinished word | ambiguous | Dante Robino \| Novecento Syrah | Dante Robino \| Novecento Malbec (94.7) | 2 |
| novecento | rarest word only | ambiguous | Dante Robino \| Novecento Syrah | Contratto \| Novecento Brut Rosé (88.8) | 2 |
| haute cabriere jour | winery + unfinished word | ambiguous | Haute Cabrière \| Pierre Jourdan Belle Rosé | Haute Cabrière \| Pierre Jourdan Brut (92.5) | 2 |
| cabriere | rarest word only | ambiguous | Haute Cabrière \| Pierre Jourdan Belle Rosé | Haute Cabrière \| Pinot Noir (88.8) | - |
| cabrere haute | typo in rarest word | ambiguous | Haute Cabrière \| Pierre Jourdan Belle Rosé | Haute Cabrière \| Chardonnay Unwooded (89.2) | - |
| rattlesnake | rarest word only | ambiguous | Steenberg \| Rattlesnake Sauvignon Blanc | Portteus \| Rattlesnake Red (90.0) | 2 |
| Special Reserve Cabernet Sauvignon-Shiraz | wine name only | ambiguous | Stellenbosch Drive \| Special Reserve Cabernet Sauvignon-Shiraz | Spier \| Special Reserve Cabernet Sauvignon-Shiraz (97.5) | 2 |
| stellenbosch drive spec | winery + unfinished word | ambiguous | Stellenbosch Drive \| Special Reserve Cabernet Sauvignon-Shiraz | Stellenbosch Drive \| Special Reserve Chardonnay-Viognier (90.8) | 2 |
| drive | rarest word only | ambiguous | Stellenbosch Drive \| Special Reserve Cabernet Sauvignon-Shiraz | Stellenbosch Drive \| Sauvignon Blanc (88.8) | - |
| drve stellenbosch | typo in rarest word | ambiguous | Stellenbosch Drive \| Special Reserve Cabernet Sauvignon-Shiraz | Stellenbosch Drive \| Sauvignon Blanc (87.0) | 4 |
| Shiraz | wine name only | ambiguous | Muratie \| Shiraz | Bellefontaine \| Shiraz (92.5) | - |
| signal | rarest word only | ambiguous | Signal Hill \| Crème de Tète Muscat d'Alexandrie-Noble Late Harvest | Signal Gun \| B.Loved Brut (88.0) | 4 |
| hardys cres | winery + unfinished word | ambiguous | Hardys \| Crest Chardonnay-Sauvignon Blanc | Hardys \| Crest Rosé (92.5) | 5 |
| hardys | rarest word only | ambiguous | Hardys \| Crest Chardonnay-Sauvignon Blanc | Hardys \| Riesling (92.5) | - |
| harys crest | typo in rarest word | ambiguous | Hardys \| Crest Chardonnay-Sauvignon Blanc | Hardys \| Crest Rosé (90.3) | 5 |
| wilyabrup | rarest word only | ambiguous | Cape Mentelle \| Wilyabrup Cabernet Sauvignon-Merlot-Cabernet Franc | Moss Wood \| Wilyabrup Chardonnay (88.8) | - |
| Single Vineyard Chardonnay | wine name only | ambiguous | Dappled \| Single Vineyard Chardonnay | Valdivieso \| Single Vineyard Chardonnay (96.2) | 3 |
| kellermeister | rarest word only | ambiguous | Kellermeister Wines \| Dry Grown Shiraz | Jost Vineyards \| Kellermeister (90.0) | - |
| kellereister wines | typo in rarest word | ambiguous | Kellermeister Wines \| Dry Grown Shiraz | Kellermeister Wines \| Sable (92.8) | - |
| angove ston | winery + unfinished word | ambiguous | Angove \| Stonegate Cabernet-Shiraz | Angove \| Stonegate Cabernet Sauvignon (90.0) | 2 |
| stonegate | rarest word only | ambiguous | Angove \| Stonegate Cabernet-Shiraz | Angove \| Stonegate Cabernet Sauvignon (88.8) | 2 |
| stongate angove | typo in rarest word | ambiguous | Angove \| Stonegate Cabernet-Shiraz | Angove \| Stonegate Cabernet Sauvignon (89.6) | 2 |
| Zinfandel Rosé | wine name only | ambiguous | Savannah \| Zinfandel Rosé | Ogio \| Zinfandel Rosé (95.0) | 3 |
| savannah | rarest word only | ambiguous | Savannah \| Zinfandel Rosé | Savannah \| Marsanne (92.5) | - |
| Russian River Valley Chardonnay | wine name only | ambiguous | La Crema \| Russian River Valley Chardonnay | Headsnapper \| Chardonnay Russian River Valley (97.0) | - |
| crema | rarest word only | ambiguous | La Crema \| Russian River Valley Chardonnay | La Crema \| Monterey Chardonnay (90.0) | - |
| Cabernet Sauvignon | wine name only | ambiguous | Scarecrow \| Cabernet Sauvignon | Castellamare \| Cabernet Sauvignon (95.0) | - |
| Cabernet Sauvignon | wine name only | ambiguous | Courtney Benham \| Cabernet Sauvignon | Castellamare \| Cabernet Sauvignon (95.0) | - |
| courtney | rarest word only | ambiguous | Courtney Benham \| Cabernet Sauvignon | Courtney Benham \| Chardonnay (90.0) | 2 |
| courney benham | typo in rarest word | ambiguous | Courtney Benham \| Cabernet Sauvignon | Courtney Benham \| Chardonnay (91.9) | 2 |
| kalin | rarest word only | ambiguous | Kalin Cellars \| Cuvée LD Chardonnay | Kalin Cellars \| Sauvignon Blanc (88.8) | 3 |
| kain cellars | typo in rarest word | ambiguous | Kalin Cellars \| Cuvée LD Chardonnay | Kalin Cellars \| Sauvignon Blanc (86.1) | 2 |
| Justice Vineyard Pinot Noir | wine name only | ambiguous | Bethel Heights \| Justice Vineyard Pinot Noir | Westrey \| Justice Vineyard Pinot Noir (97.0) | 3 |
| bethel | rarest word only | ambiguous | Bethel Heights \| Justice Vineyard Pinot Noir | Bethel Heights \| Riesling (90.0) | - |
| betel heights | typo in rarest word | ambiguous | Bethel Heights \| Justice Vineyard Pinot Noir | Bethel Heights \| Riesling (90.4) | - |
| Syrah (Organic) | wine name only | ambiguous | Orleans Hill \| Syrah (Organic) | Frey \| Organic Syrah (95.0) | 3 |
| Cabernet Sauvignon | wine name only | ambiguous | Housley's Century Oak Winery \| Cabernet Sauvignon | Castellamare \| Cabernet Sauvignon (95.0) | - |
| Pinot Noir | wine name only | ambiguous | Whitehall Lane \| Pinot Noir | Faccin \| Pinot Noir (95.0) | - |
| whitehall | rarest word only | ambiguous | Whitehall Lane \| Pinot Noir | Whitehall Lane \| Chardonnay (90.0) | - |
| whithall lane | typo in rarest word | ambiguous | Whitehall Lane \| Pinot Noir | Whitehall Lane \| Belmuscato (92.0) | - |
| Slate | wine name only | ambiguous | Black Ankle \| Slate | Clean Slate \| Riesling (90.0) | 2 |
| vigneron | rarest word only | ambiguous | Winter's Hill Estate \| Cuvée du Vigneron Pinot Noir | Eric Morgat Vigneron \| Fidès (88.8) | - |
| corbeau | rarest word only | ambiguous | Elyse \| Le Corbeau Hudson Vineyard | Corbeau Wines \| Pixels Ancellotta (88.8) | 2 |
| Viognier | wine name only | ambiguous | Cedarville Vineyard \| Viognier | SIMI \| Viognier (92.5) | - |
| cedarville | rarest word only | ambiguous | Cedarville Vineyard \| Viognier | Cedarville Vineyard \| Syrah (90.0) | 2 |
| cedarille vineyard | typo in rarest word | ambiguous | Cedarville Vineyard \| Viognier | Cedarville Vineyard \| Syrah (91.7) | 4 |
| coupe | rarest word only | ambiguous | Seven of Hearts \| Coupe's Cuvée Pinot Noir | Monte Rossa \| Coupé (90.0) | 3 |
| madrona sign | winery + unfinished word | ambiguous | Madrona \| Signature Dry Riesling | Madrona \| Signature Quintet (92.7) | 3 |
| madrona | rarest word only | ambiguous | Madrona \| Signature Dry Riesling | Madrona \| Gewürztraminer (92.5) | - |
| madona signature | typo in rarest word | ambiguous | Madrona \| Signature Dry Riesling | Madrona \| Signature Quintet (90.9) | 3 |
| Merlot | wine name only | ambiguous | Mason Cellars \| Merlot | Almadén \| Merlot (92.5) | - |
| mason | rarest word only | ambiguous | Mason Cellars \| Merlot | Fortnum and Mason \| Claret (90.0) | 2 |
| Zinfandel | wine name only | ambiguous | Mariah \| Zinfandel | Gelfand \| Zinfandel (92.5) | - |
| Sauvignon Blanc | wine name only | ambiguous | Lila \| Sauvignon Blanc | Aracuri \| Sauvignon Blanc (95.0) | - |
| lia sauvignon | typo in rarest word | wrong | Lila \| Sauvignon Blanc | Santa Liana \| Sauvignon Blanc (91.9) | - |
| Vidal Blanc | wine name only | ambiguous | Chateau LaFayette Reneau \| Vidal Blanc | Ferrante \| Vidal Blanc (95.0) | - |
| lafayette | rarest word only | ambiguous | Chateau LaFayette Reneau \| Vidal Blanc | Chateau LaFayette Reneau \| Merlot (88.8) | 4 |
| lafaette chateau | typo in rarest word | ambiguous | Chateau LaFayette Reneau \| Vidal Blanc | Chateau LaFayette Reneau \| Merlot (88.7) | - |
| Cabernet Sauvignon | wine name only | ambiguous | Indian Rock \| Cabernet Sauvignon | Castellamare \| Cabernet Sauvignon (95.0) | - |
| Pinot Noir | wine name only | ambiguous | Mud House \| Pinot Noir | Faccin \| Pinot Noir (95.0) | - |
| house | rarest word only | ambiguous | Mud House \| Pinot Noir | Big House \| Red (90.0) | - |
| hose pinot | typo in rarest word | ambiguous | Mud House \| Pinot Noir | Tall Horse \| Pinotage (86.8) | 4 |
| lazaridi | rarest word only | ambiguous | Costa Lazaridi \| Château Julia Chardonnay | Costa Lazaridi \| Assyrtiko (90.0) | - |
| lazaidi costa | typo in rarest word | ambiguous | Costa Lazaridi \| Château Julia Chardonnay | Costa Lazaridi \| Assyrtiko (91.5) | - |
| Grüner Veltliner | wine name only | ambiguous | Weingut Frank \| Grüner Veltliner | Pratsch \| Grüner Veltliner (95.0) | - |
| frank | rarest word only | ambiguous | Weingut Frank \| Grüner Veltliner | Dr. Konstantin Frank \| Cabernet Franc (91.0) | - |
| frnk weingut | typo in rarest word | ambiguous | Weingut Frank \| Grüner Veltliner | Weingut Frank \| Riesling (88.6) | 2 |
| winzer krems sand | winery + unfinished word | ambiguous | Winzer Krems \| Ried Sandgrube Grüner Veltliner | Winzer Krems \| Kremser Sandgrube Grüner Veltliner (93.3) | 5 |
| sandgrube | rarest word only | ambiguous | Winzer Krems \| Ried Sandgrube Grüner Veltliner | Aigner \| Muskateller Sandgrube Trocken (88.8) | 5 |
| sandrube winzer | typo in rarest word | ambiguous | Winzer Krems \| Ried Sandgrube Grüner Veltliner | Winzer Krems \| Sandgrube 13 Neuburger (87.9) | 5 |
| myskhako cuve | winery + unfinished word | ambiguous | Мысхако (Myskhako) \| Кюве Каберне Совиньон-Мерло (Cuvée Cabernet Sauvignon-Merlot) | Мысхако (Myskhako) \| Кюве Брют Белое (Cuvée Brut white) (90.3) | 2 |
| myskhako | rarest word only | ambiguous | Мысхако (Myskhako) \| Кюве Каберне Совиньон-Мерло (Cuvée Cabernet Sauvignon-Merlot) | Мысхако (Myskhako) \| Каберне Фран (Cabernet Franc) (90.0) | 4 |
| myskako cuvee | typo in rarest word | ambiguous | Мысхако (Myskhako) \| Кюве Каберне Совиньон-Мерло (Cuvée Cabernet Sauvignon-Merlot) | Мысхако (Myskhako) \| Кюве Брют Белое (Cuvée Brut white) (88.4) | 2 |
| cristi | rarest word only | ambiguous | Chateau Cristi \| Cuvée Rouge Royal | Santa Cristina \| Toscana (88.2) | 2 |
| Premium Pinot Noir | wine name only | ambiguous | Fischer \| Premium Pinot Noir | Duette \| Premium Pinot Noir (96.2) | 2 |
| fischer | rarest word only | ambiguous | Fischer \| Premium Pinot Noir | Fischer \| Zweigelt (92.5) | - |
| Riesling | wine name only | ambiguous | Mathias \| Riesling | Dönnhoff \| Riesling (92.5) | - |
| Cabernet Franc Rosé | wine name only | ambiguous | Tajna \| Cabernet Franc Rosé | Valmarino \| Cabernet Franc Rosé (96.2) | - |
| tana cabernet | typo in rarest word | wrong | Tajna \| Cabernet Franc Rosé | Lapostolle \| Tanao Carmenère-Merlot-Cabernet Sauvignon (86.8) | - |
| bostavan medi | winery + unfinished word | ambiguous | Bostavan \| Gold Merlot Medium Sweet | Bostavan \| Chardonnay Medium Sweet (90.2) | 2 |
| bostavan | rarest word only | ambiguous | Bostavan \| Gold Merlot Medium Sweet | Bostavan \| Moscato Dolce (90.0) | - |
| Pinot Noir Rosé | wine name only | ambiguous | Luna Estate \| Pinot Noir Rosé | Leitz \| Pinot Noir Rosè (96.3) | - |
| luna | rarest word only | ambiguous | Luna Estate \| Pinot Noir Rosé | Avondale \| La Luna (92.5) | - |
| lua estate | typo in rarest word | not found | Luna Estate \| Pinot Noir Rosé | Pinalta \| Pingo de Lua (62.1) | - |
| Chasselas de Romandie | wine name only | ambiguous | Cave Duprée \| Chasselas de Romandie | Devinière \| Chasselas de Romandie (95.0) | 3 |

Every query, with its top 5, is in `typed.csv`.
