// Affordable foods available in Algeria. Values per 100 g (or 100 ml), raw/dry unless stated.
// Nutrition values are standard reference averages (approximate). Prices are ROUGH
// estimates in DZD for orientation only — edit them in the app to match your shop.
// price: { v: DZD, per: 'kg' | 'L' | 'unit' }   unit: household measure { g, fr, en }

const F = (id, fr, en, cat, kcal, p, c, f, fib, unit, price, season) => ({
  id, n: { fr, en }, cat, per100: { kcal, p, c, f, fib }, unit, price, season,
});
const U = (g, fr, en) => ({ g, fr, en });

export const FOODS = [
  // Dairy & eggs
  F('egg', 'Œuf', 'Egg', 'protein', 143, 12.6, 0.7, 9.5, 0, U(50, '1 œuf', '1 egg'), { v: 25, per: 'unit' }),
  F('milk_sachet', 'Lait en sachet (partiellement écrémé)', 'Bagged milk (semi-skimmed)', 'dairy', 46, 3.2, 4.8, 1.5, 0, U(250, '1 verre (250 ml)', '1 glass (250 ml)'), { v: 25, per: 'L' }),
  F('milk_whole', 'Lait entier (brique)', 'Whole milk (carton)', 'dairy', 61, 3.2, 4.8, 3.3, 0, U(250, '1 verre (250 ml)', '1 glass (250 ml)'), { v: 130, per: 'L' }),
  F('milk_powder', 'Lait en poudre entier', 'Whole milk powder', 'dairy', 496, 26, 38, 27, 0, U(10, '1 c. à soupe (10 g)', '1 tbsp (10 g)'), { v: 1200, per: 'kg' }),
  F('lben', 'Lben', 'Lben (fermented milk)', 'dairy', 40, 3.3, 4.5, 1, 0, U(250, '1 verre (250 ml)', '1 glass (250 ml)'), { v: 60, per: 'L' }),
  F('raib', 'Raïb', 'Raib (set curd)', 'dairy', 55, 3.4, 4.6, 2.5, 0, U(125, '1 pot', '1 pot'), { v: 80, per: 'L' }),
  F('yogurt', 'Yaourt nature', 'Plain yogurt', 'dairy', 61, 3.5, 4.7, 3.3, 0, U(100, '1 pot (100 g)', '1 pot (100 g)'), { v: 30, per: 'unit' }),
  F('jben', 'Fromage frais (jben)', 'Fresh cheese (jben)', 'dairy', 100, 11, 3, 5, 0, U(50, '1 portion (50 g)', '1 portion (50 g)'), { v: 700, per: 'kg' }),
  F('cheese_portion', 'Fromage fondu en portion', 'Processed cheese wedge', 'dairy', 250, 11, 6, 20, 0, U(17, '1 portion', '1 wedge'), { v: 20, per: 'unit' }),
  F('camembert', 'Camembert local', 'Local camembert', 'dairy', 300, 20, 0.5, 24, 0, U(30, '1 part (30 g)', '1 slice (30 g)'), { v: 1100, per: 'kg' }),

  // Grains & starches
  F('oats', 'Flocons d’avoine', 'Rolled oats', 'grain', 389, 16.9, 66, 6.9, 10.6, U(40, '4 c. à soupe (40 g)', '4 tbsp (40 g)'), { v: 450, per: 'kg' }),
  F('bread', 'Pain baguette', 'Baguette bread', 'grain', 270, 9, 55, 1.5, 2.7, U(250, '1 baguette (250 g)', '1 baguette (250 g)'), { v: 15, per: 'unit' }),
  F('bread_whole', 'Pain complet', 'Whole-wheat bread', 'grain', 250, 10, 45, 3, 7, U(100, '½ pain', '½ loaf'), { v: 40, per: 'unit' }),
  F('kesra', 'Kesra / matlouh (galette de semoule)', 'Kesra / matlouh (semolina flatbread)', 'grain', 290, 8, 55, 4.5, 3, U(100, '¼ galette', '¼ flatbread'), { v: 300, per: 'kg' }),
  F('couscous', 'Couscous (sec)', 'Couscous (dry)', 'grain', 376, 12.8, 77, 0.6, 5, U(80, '1 assiette (80 g sec)', '1 plate (80 g dry)'), { v: 180, per: 'kg' }),
  F('rice', 'Riz (sec)', 'Rice (dry)', 'grain', 360, 6.7, 79, 0.6, 1.3, U(80, '1 portion (80 g sec)', '1 portion (80 g dry)'), { v: 220, per: 'kg' }),
  F('pasta', 'Pâtes (sèches)', 'Pasta (dry)', 'grain', 371, 13, 75, 1.5, 3.2, U(100, '1 assiette (100 g sec)', '1 plate (100 g dry)'), { v: 140, per: 'kg' }),
  F('rechta', 'Rechta (sèche)', 'Rechta noodles (dry)', 'grain', 360, 12, 73, 1.5, 3, U(100, '1 assiette (100 g sec)', '1 plate (100 g dry)'), { v: 250, per: 'kg' }),
  F('frik', 'Frik (blé vert concassé)', 'Frik (cracked green wheat)', 'grain', 350, 13, 72, 2.5, 12, U(40, '3 c. à soupe (40 g)', '3 tbsp (40 g)'), { v: 500, per: 'kg' }),
  F('tchicha', 'Tchicha (orge concassée)', 'Tchicha (barley grits)', 'grain', 352, 10, 78, 1.2, 15, U(40, '3 c. à soupe (40 g)', '3 tbsp (40 g)'), { v: 350, per: 'kg' }),
  F('semolina', 'Semoule fine', 'Fine semolina', 'grain', 360, 12.7, 73, 1, 3.9, U(40, '3 c. à soupe (40 g)', '3 tbsp (40 g)'), { v: 120, per: 'kg' }),
  F('potato', 'Pomme de terre', 'Potato', 'veg', 77, 2, 17, 0.1, 2.2, U(150, '1 moyenne', '1 medium'), { v: 90, per: 'kg' }),
  F('chickpea_flour', 'Farine de pois chiches', 'Chickpea flour', 'legume', 387, 22, 58, 6.7, 10.8, U(30, '3 c. à soupe (30 g)', '3 tbsp (30 g)'), { v: 400, per: 'kg' }),

  // Legumes
  F('lentils', 'Lentilles (sèches)', 'Lentils (dry)', 'legume', 352, 24.6, 63, 1.1, 10.7, U(70, '1 portion (70 g sec)', '1 portion (70 g dry)'), { v: 300, per: 'kg' }),
  F('chickpeas', 'Pois chiches (secs)', 'Chickpeas (dry)', 'legume', 364, 19, 61, 6, 17, U(40, '1 poignée (40 g sec)', '1 handful (40 g dry)'), { v: 350, per: 'kg' }),
  F('white_beans', 'Haricots blancs (secs)', 'White beans (dry)', 'legume', 333, 23, 60, 0.8, 15, U(70, '1 portion (70 g sec)', '1 portion (70 g dry)'), { v: 380, per: 'kg' }),
  F('split_peas', 'Pois cassés (secs)', 'Split peas (dry)', 'legume', 341, 24, 60, 1.2, 25, U(70, '1 portion (70 g sec)', '1 portion (70 g dry)'), { v: 300, per: 'kg' }),

  // Meat & fish
  F('chicken_breast', 'Blanc de poulet (cru)', 'Chicken breast (raw)', 'protein', 120, 22.5, 0, 2.6, 0, U(150, '1 filet', '1 fillet'), { v: 750, per: 'kg' }),
  F('chicken_leg', 'Cuisse de poulet sans peau (crue)', 'Skinless chicken leg (raw)', 'protein', 130, 19.6, 0, 5.5, 0, U(150, '1 cuisse (chair)', '1 leg (meat)'), { v: 450, per: 'kg' }),
  F('turkey', 'Escalope de dinde (crue)', 'Turkey cutlet (raw)', 'protein', 110, 24, 0, 1, 0, U(120, '1 escalope', '1 cutlet'), { v: 900, per: 'kg' }),
  F('beef_mince', 'Viande hachée (15 % MG, crue)', 'Minced beef (15 % fat, raw)', 'protein', 215, 18.6, 0, 15, 0, U(100, '1 portion', '1 portion'), { v: 2200, per: 'kg' }),
  F('liver', 'Foie de bœuf (cru)', 'Beef liver (raw)', 'protein', 135, 20, 3.9, 3.6, 0, U(100, '1 portion', '1 portion'), { v: 1800, per: 'kg' }),
  F('sardines', 'Sardines fraîches (crues)', 'Fresh sardines (raw)', 'protein', 135, 20, 0, 6, 0, U(150, '4–5 sardines', '4–5 sardines'), { v: 600, per: 'kg' }),
  F('sardines_can', 'Sardines en conserve (égouttées)', 'Canned sardines (drained)', 'protein', 208, 24.6, 0, 11.5, 0, U(90, '1 boîte égouttée', '1 can drained'), { v: 220, per: 'unit' }),
  F('tuna_can', 'Thon en conserve à l’huile (égoutté)', 'Canned tuna in oil (drained)', 'protein', 198, 29, 0, 8, 0, U(110, '1 boîte égouttée', '1 can drained'), { v: 280, per: 'unit' }),
  F('tuna_water', 'Thon au naturel (égoutté)', 'Canned tuna in water (drained)', 'protein', 116, 26, 0, 1, 0, U(110, '1 boîte égouttée', '1 can drained'), { v: 300, per: 'unit' }),
  F('merlan', 'Merlan / poisson blanc (cru)', 'Whiting / white fish (raw)', 'protein', 90, 18.5, 0, 1, 0, U(150, '1 portion', '1 portion'), { v: 900, per: 'kg' }),

  // Fats, nuts, sweet
  F('peanuts', 'Cacahuètes grillées', 'Roasted peanuts', 'fat', 567, 25.8, 16, 49, 8.5, U(30, '1 poignée (30 g)', '1 handful (30 g)'), { v: 800, per: 'kg' }),
  F('peanut_butter', 'Beurre de cacahuète', 'Peanut butter', 'fat', 588, 25, 20, 50, 6, U(16, '1 c. à soupe', '1 tbsp'), { v: 1800, per: 'kg' }),
  F('olive_oil', 'Huile d’olive', 'Olive oil', 'fat', 884, 0, 0, 100, 0, U(10, '1 c. à soupe (10 g)', '1 tbsp (10 g)'), { v: 1100, per: 'L' }),
  F('sunflower_oil', 'Huile de table', 'Vegetable oil', 'fat', 884, 0, 0, 100, 0, U(10, '1 c. à soupe (10 g)', '1 tbsp (10 g)'), { v: 650, per: 'L' }),
  F('butter', 'Beurre', 'Butter', 'fat', 717, 0.9, 0.1, 81, 0, U(10, '1 noisette (10 g)', '1 pat (10 g)'), { v: 1600, per: 'kg' }),
  F('olives', 'Olives noires', 'Black olives', 'fat', 115, 0.8, 6, 10.7, 3.2, U(30, '8 olives', '8 olives'), { v: 600, per: 'kg' }),
  F('honey', 'Miel', 'Honey', 'sweet', 304, 0.3, 82, 0, 0.2, U(20, '1 c. à soupe', '1 tbsp'), { v: 4000, per: 'kg' }),
  F('jam', 'Confiture', 'Jam', 'sweet', 250, 0.4, 62, 0.1, 1, U(20, '1 c. à soupe', '1 tbsp'), { v: 500, per: 'kg' }),
  F('sugar', 'Sucre', 'Sugar', 'sweet', 400, 0, 100, 0, 0, U(5, '1 c. à café', '1 tsp'), { v: 95, per: 'kg' }),

  // Fruit
  F('dates', 'Dattes (deglet nour)', 'Dates (deglet nour)', 'fruit', 282, 2.5, 75, 0.4, 8, U(8, '1 datte', '1 date'), { v: 700, per: 'kg' }, [9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8]),
  F('banana', 'Banane', 'Banana', 'fruit', 89, 1.1, 23, 0.3, 2.6, U(120, '1 banane', '1 banana'), { v: 300, per: 'kg' }),
  F('orange', 'Orange', 'Orange', 'fruit', 47, 0.9, 12, 0.1, 2.4, U(150, '1 orange', '1 orange'), { v: 150, per: 'kg' }, [11, 12, 1, 2, 3, 4]),
  F('mandarin', 'Mandarine / clémentine', 'Mandarin / clementine', 'fruit', 53, 0.8, 13, 0.3, 1.8, U(80, '1 fruit', '1 fruit'), { v: 180, per: 'kg' }, [11, 12, 1, 2]),
  F('apple', 'Pomme', 'Apple', 'fruit', 52, 0.3, 14, 0.2, 2.4, U(150, '1 pomme', '1 apple'), { v: 300, per: 'kg' }),
  F('watermelon', 'Pastèque', 'Watermelon', 'fruit', 30, 0.6, 7.6, 0.2, 0.4, U(300, '1 tranche', '1 slice'), { v: 60, per: 'kg' }, [6, 7, 8, 9]),
  F('melon', 'Melon', 'Melon', 'fruit', 34, 0.8, 8, 0.2, 0.9, U(200, '1 tranche', '1 slice'), { v: 120, per: 'kg' }, [6, 7, 8, 9]),
  F('figs', 'Figues fraîches', 'Fresh figs', 'fruit', 74, 0.8, 19, 0.3, 2.9, U(50, '1 figue', '1 fig'), { v: 400, per: 'kg' }, [7, 8, 9]),
  F('grapes', 'Raisin', 'Grapes', 'fruit', 69, 0.7, 18, 0.2, 0.9, U(150, '1 grappe', '1 bunch'), { v: 300, per: 'kg' }, [8, 9, 10]),
  F('dried_figs', 'Figues sèches', 'Dried figs', 'fruit', 249, 3.3, 64, 0.9, 9.8, U(20, '1 figue', '1 fig'), { v: 1200, per: 'kg' }),

  // Vegetables
  F('tomato', 'Tomate', 'Tomato', 'veg', 18, 0.9, 3.9, 0.2, 1.2, U(120, '1 tomate', '1 tomato'), { v: 100, per: 'kg' }),
  F('tomato_paste', 'Concentré de tomate', 'Tomato paste', 'veg', 82, 4.3, 19, 0.5, 4.1, U(15, '1 c. à soupe', '1 tbsp'), { v: 400, per: 'kg' }),
  F('onion', 'Oignon', 'Onion', 'veg', 40, 1.1, 9.3, 0.1, 1.7, U(100, '1 oignon', '1 onion'), { v: 70, per: 'kg' }),
  F('carrot', 'Carotte', 'Carrot', 'veg', 41, 0.9, 9.6, 0.2, 2.8, U(80, '1 carotte', '1 carrot'), { v: 80, per: 'kg' }),
  F('zucchini', 'Courgette', 'Zucchini', 'veg', 17, 1.2, 3.1, 0.3, 1, U(150, '1 courgette', '1 zucchini'), { v: 100, per: 'kg' }),
  F('pepper', 'Poivron', 'Bell pepper', 'veg', 26, 1, 6, 0.3, 2.1, U(120, '1 poivron', '1 pepper'), { v: 150, per: 'kg' }),
  F('turnip', 'Navet', 'Turnip', 'veg', 28, 0.9, 6.4, 0.1, 1.8, U(100, '1 navet', '1 turnip'), { v: 80, per: 'kg' }),
  F('spinach', 'Épinards / blettes', 'Spinach / chard', 'veg', 23, 2.9, 3.6, 0.4, 2.2, U(100, '1 poignée cuite', '1 cooked handful'), { v: 120, per: 'kg' }),
  F('lettuce', 'Salade verte', 'Lettuce', 'veg', 15, 1.4, 2.9, 0.2, 1.3, U(80, '1 bol', '1 bowl'), { v: 100, per: 'kg' }),
  F('cucumber', 'Concombre', 'Cucumber', 'veg', 15, 0.7, 3.6, 0.1, 0.5, U(150, '1 concombre', '1 cucumber'), { v: 100, per: 'kg' }),
  F('cabbage', 'Chou', 'Cabbage', 'veg', 25, 1.3, 5.8, 0.1, 2.5, U(100, '1 portion', '1 portion'), { v: 70, per: 'kg' }),
  F('peas', 'Petits pois (surgelés ou frais)', 'Green peas', 'veg', 81, 5.4, 14, 0.4, 5.1, U(80, '1 portion', '1 portion'), { v: 300, per: 'kg' }),
  F('green_beans', 'Haricots verts', 'Green beans', 'veg', 31, 1.8, 7, 0.2, 2.7, U(100, '1 portion', '1 portion'), { v: 200, per: 'kg' }),
  F('garlic', 'Ail', 'Garlic', 'veg', 149, 6.4, 33, 0.5, 2.1, U(5, '1 gousse', '1 clove'), { v: 600, per: 'kg' }),
  F('coriander', 'Coriandre / persil', 'Coriander / parsley', 'veg', 23, 2.1, 3.7, 0.5, 2.8, U(10, '1 petite botte', '1 small bunch'), { v: 20, per: 'unit' }),
  F('flour', 'Farine de blé', 'Wheat flour', 'grain', 364, 10.3, 76, 1, 2.7, U(30, '3 c. à soupe (30 g)', '3 tbsp (30 g)'), { v: 100, per: 'kg' }),
  F('vermicelli', 'Vermicelles (cheveux d’ange)', 'Vermicelli', 'grain', 371, 13, 75, 1.5, 3, U(40, '1 poignée (40 g)', '1 handful (40 g)'), { v: 160, per: 'kg' }),
  F('berkoukes', 'Berkoukes / mhamsa (sec)', 'Berkoukes (large couscous, dry)', 'grain', 360, 12, 73, 1.5, 3, U(100, '1 assiette (100 g sec)', '1 plate (100 g dry)'), { v: 250, per: 'kg' }),
  F('fava_dry', 'Fèves sèches', 'Dried fava beans', 'legume', 341, 26, 58, 1.5, 25, U(70, '1 portion (70 g sec)', '1 portion (70 g dry)'), { v: 350, per: 'kg' }),
  F('beef_stew', 'Viande de bœuf maigre (crue)', 'Lean beef (raw)', 'protein', 150, 21, 0, 7, 0, U(100, '1 portion', '1 portion'), { v: 2400, per: 'kg' }),
  F('mackerel_can', 'Maquereau en conserve (égoutté)', 'Canned mackerel (drained)', 'protein', 220, 21, 0, 15, 0, U(90, '1 boîte égouttée', '1 can drained'), { v: 230, per: 'unit' }),
  F('eggplant', 'Aubergine', 'Eggplant', 'veg', 25, 1, 6, 0.2, 3, U(250, '1 aubergine', '1 eggplant'), { v: 120, per: 'kg' }),
  F('cauliflower', 'Chou-fleur', 'Cauliflower', 'veg', 25, 1.9, 5, 0.3, 2, U(150, '1 portion', '1 portion'), { v: 100, per: 'kg' }),
  F('pumpkin', 'Courge / potiron', 'Pumpkin', 'veg', 26, 1, 6.5, 0.1, 0.5, U(150, '1 portion', '1 portion'), { v: 100, per: 'kg' }),
  F('lemon', 'Citron', 'Lemon', 'fruit', 29, 1.1, 6, 0.3, 2.8, U(60, '1 citron', '1 lemon'), { v: 250, per: 'kg' }),
];

export const FOOD_CATEGORIES = {
  protein: { fr: 'Protéines', en: 'Protein' },
  dairy: { fr: 'Produits laitiers', en: 'Dairy' },
  grain: { fr: 'Céréales & féculents', en: 'Grains & starches' },
  legume: { fr: 'Légumineuses', en: 'Legumes' },
  fat: { fr: 'Graisses & oléagineux', en: 'Fats & nuts' },
  sweet: { fr: 'Sucré', en: 'Sweet' },
  fruit: { fr: 'Fruits', en: 'Fruit' },
  veg: { fr: 'Légumes', en: 'Vegetables' },
  custom: { fr: 'Mes aliments', en: 'My foods' },
};

/** Cheaper alternatives (same role in a meal). */
export const SUBSTITUTES = {
  chicken_breast: ['chicken_leg', 'sardines', 'egg', 'lentils'],
  chicken_leg: ['sardines', 'egg', 'lentils'],
  turkey: ['chicken_leg', 'chicken_breast'],
  beef_mince: ['chicken_leg', 'lentils', 'liver'],
  sardines: ['sardines_can', 'tuna_can', 'egg'],
  tuna_can: ['sardines_can', 'egg', 'chickpeas'],
  tuna_water: ['tuna_can', 'sardines_can'],
  merlan: ['sardines', 'tuna_can'],
  milk_whole: ['milk_sachet', 'lben', 'milk_powder'],
  yogurt: ['lben', 'raib'],
  jben: ['yogurt', 'egg'],
  camembert: ['cheese_portion', 'jben'],
  oats: ['semolina', 'bread'],
  rice: ['couscous', 'pasta', 'potato'],
  rechta: ['pasta'],
  frik: ['tchicha', 'semolina'],
  peanut_butter: ['peanuts'],
  olive_oil: ['sunflower_oil'],
  banana: ['dates', 'orange', 'apple'],
  honey: ['dates', 'jam'],
  white_beans: ['lentils', 'chickpeas'],
  bread_whole: ['bread', 'kesra'],
  beef_stew: ['chicken_leg', 'lentils'],
  mackerel_can: ['sardines_can', 'tuna_can'],
  fava_dry: ['chickpeas', 'lentils'],
  berkoukes: ['couscous', 'pasta'],
};

const BY_ID = Object.fromEntries(FOODS.map((f) => [f.id, f]));
export function baseFood(id) {
  return BY_ID[id] || null;
}
