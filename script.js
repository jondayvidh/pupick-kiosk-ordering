'use strict';

const KIOSK_W = 1080;
const KIOSK_H = 1920;
const MOBILE_MAX = 760;
const MAX_SCALE = 2;

const IDLE_MS = 60000;
const WARN_S = 10;
const SUMMARY_IDLE_MS = 60000;

const MODAL_OUT_MS = 320; // keep in step with the exit transitions of .overlay and .modal in styles.css
const SWAP_LOCK_MS = 350;
const TOAST_MS = 2200;
const UNDO_MS = 5000;
const FOUND_MS = 2400;
const PRINT_MS = 2000;
// Printing is simulated. The failure rate only exists to exercise the retry / continue flow.
// Set it to 0 and call the real printer inside simulatePrinting() once hardware is connected.
const PRINT_FAIL_RATE = .1;

const HERO_DWELL_MS = 3200;
const MAX_QTY = 20;
const STEP_NAMES = ['Stall', 'Menu', 'Review', 'Summary'];
const STEP_OF = { stalls: 1, menu: 2, cart: 3, summary: 4 };
const HERO_PHRASES = ['Pick a stall.', 'Pick a meal.', 'Pick it up.'];

/* ---------- Illustrated icons ----------
   Icons are drawn the way the landing illustration is: on a pixel grid, in stepped silhouettes and in the
   same maroon, cream and gold palette. Each map below is one icon (. = empty). Stall icons are 16 x 16
   sprites with a dark outline so they read on both the maroon and the cream tiles. Interface icons are
   12 x 12 glyphs that take the colour of the text around them (#), plus one gold accent (a). */
function pixelSvg(rows, pal) {
  const w = rows[0].length, h = rows.length, runs = {};
  rows.forEach((row, y) => {
    for (let x = 0; x < w;) {
      const k = row[x];
      if (k === '.') { x++; continue; }
      let n = 1;
      while (row[x + n] === k) n++;
      (runs[k] = runs[k] || []).push(`M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
  });
  const paths = Object.keys(runs).map(k =>
    `<path ${pal ? `fill="${pal[k]}"` : `class="${k === 'a' ? 'a' : 'c'}"`} d="${runs[k].join('')}"/>`).join('');
  return `<svg class="px" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${paths}</svg>`;
}

const STALL_PAL = { k: '#4a0b12', m: '#86111a', t: '#8c1015', r: '#b93f1b', e: '#cc651f', o: '#de8a27', g: '#e8b53e', y: '#ffe08a', d: '#c98f2a', c: '#f4e7c4', w: '#fff6dc', s: '#dcc48f' };
const STALL_ART = {
  hapag: [
    '....d....d......',
    '.....d....d.....',
    '....d....d......',
    '......kkkk......',
    '.....kyggdk.....',
    '..kkkkkkkkkkkk..',
    '.kgwggggggggdgk.',
    '.kkkkkkkkkkkkkk.',
    '..koyeeeeeertk..',
    'kdkoyeeeeeertkdk',
    'kkkoyeeeeeertkkk',
    '..koyeeeeeertk..',
    '...koeeeeeertk..',
    '....krrrrrrk....',
    'gggggggggggggggg',
    'kkkkkkkkkkkkkkkk'
  ],
  timplado: [
    '................',
    '.kkkk.kkkk.kkkk.',
    '.kyok.kyok.kyok.',
    'dkeekdkeekdkeekd',
    '.krrk.krrk.krrk.',
    '.kkkk.kkkk.kkkk.',
    '..y....y....y...',
    '.yoy..yoy..yoy..',
    'yoeoyyoeoyyoeoy.',
    'kkkkkkkkkkkkkkkk',
    'kmoommoommoommmk',
    'kmmmgmmmmgmmmmmk',
    '.kmmmmmmmmmmmmk.',
    '.kk..........kk.',
    '.kk..........kk.',
    '................'
  ],
  piging: [
    'kkkkkkkkkkkkkkkk',
    '.ggg.ccc.ooo.ddd',
    '..gkk.c...okk.d.',
    '..keekkkkkkeek..',
    '.keeeeooooeeeek.',
    '..kkooyyoyookk..',
    '..kooyooooyook..',
    '.kookooooookook.',
    '.korooyyyyoorok.',
    '..koeyyyyyyeok..',
    '..kooykyykyook..',
    '...kkoyyyyokk...',
    '.....kkkkkk.....',
    'kwwwwwwwwwwwwwwk',
    'kcccccccccccccck',
    'kkkkkkkkkkkkkkkk'
  ],
  hain: [
    '....d...d.......',
    '.....d...d....kk',
    '....d...d....kgk',
    '.........kk.kgk.',
    '..kkgggggggkgk..',
    '.kggwggygggkk...',
    '.kcccccccccck...',
    '.kcwccccccccsk..',
    '.kdmdmdmdmdmsk..',
    '.kcccccccccssk..',
    '..kccccccccsk...',
    '...kssssssdk....',
    '....kddddddk....',
    '...kkkkkkkkkk...',
    '................',
    '................'
  ],
  lasang: [
    '................',
    '................',
    '......kkkk......',
    '.....kccwck.....',
    '....kcwwccck....',
    '..kkkcccccckkk..',
    '.kcccccsssrrrrk.',
    'kccwwwccrroyorrk',
    'kcccccckrrrrrrrk',
    '.kcscsskkrrtttk.',
    'kkkkkkkkkkkkkkkk',
    'kyyyyyyyyyyyyyyk',
    'kgdgdgdgdgdgdgdk',
    '.kgdgdgdgdgdgdk.',
    '..kkkkkkkkkkkk..',
    '................'
  ],
  salo: [
    '......gd.rt.....',
    '......gd.rt.....',
    '.....kgdkrt.....',
    '....kmgdmrtkk...',
    '...kmmrrmmyyyk..',
    '...kmtmmtmyoyyk.',
    '...kkmmmmmyyeek.',
    '..kwwwwwwwwwwk..',
    '..kcccccccccck..',
    '...koyooyoyok...',
    '...kcccccccck...',
    '...kttmttmttk...',
    '....kcccccck....',
    '....kssssssk....',
    '....kkkkkkkk....',
    '................'
  ]
};
const UI_ART = {
  back: [
    '............',
    '............',
    '......##....',
    '.....##.....',
    '....##......',
    '...##.......',
    '...##.......',
    '....##......',
    '.....##.....',
    '......##....',
    '............',
    '............'
  ],
  search: [
    '............',
    '..######....',
    '.##....##...',
    '.#.aa...#...',
    '.#.a....#...',
    '.#......#...',
    '.#......#...',
    '.##....##...',
    '..######....',
    '........##..',
    '.........##.',
    '..........##'
  ],
  close: [
    '............',
    '............',
    '..##....##..',
    '...##..##...',
    '....####....',
    '.....##.....',
    '.....##.....',
    '....####....',
    '...##..##...',
    '..##....##..',
    '............',
    '............'
  ],
  plus: [
    '............',
    '............',
    '.....##.....',
    '.....##.....',
    '.....##.....',
    '..########..',
    '..########..',
    '.....##.....',
    '.....##.....',
    '.....##.....',
    '............',
    '............'
  ],
  cart: [
    '............',
    '....####....',
    '...##..##...',
    '...#....#...',
    '...#....#...',
    '.##########.',
    '.#a#a#a#a##.',
    '.##########.',
    '..#a#a#a##..',
    '..########..',
    '............',
    '............'
  ],
  check: [
    '............',
    '............',
    '.........##.',
    '........##..',
    '.......##...',
    '.##...##....',
    '..##.##.....',
    '...###......',
    '....##......',
    '............',
    '............',
    '............'
  ],
  clock: [
    '............',
    '...######...',
    '..##....##..',
    '.##..aa..##.',
    '.#...aa...#.',
    '.#...aa...#.',
    '.#...aaaa.#.',
    '.##......##.',
    '..##....##..',
    '...######...',
    '............',
    '............'
  ],
  warn: [
    '............',
    '.....##.....',
    '....#..#....',
    '....#aa#....',
    '...##aa##...',
    '...#.aa.#...',
    '..##.aa.##..',
    '..#......#..',
    '.##..aa..##.',
    '.#........#.',
    '.##########.',
    '............'
  ]
};
const ic = Object.fromEntries(Object.entries(UI_ART).map(([k, rows]) => [k, pixelSvg(rows)]));
const stallIcon = Object.fromEntries(Object.entries(STALL_ART).map(([k, rows]) => [k, pixelSvg(rows, STALL_PAL)]));
const tile = (stall, extra = '') => `<div class="ph${extra ? ` ${extra}` : ''}" aria-hidden="true">${stall.icon}</div>`;

/* ---------- Sample menu data ----------
   Illustrative stall concepts and dishes only. They are not real PUP Lagoon vendors,
   menus or prices. Each stall owns its categories, items and customization options.
   Option groups: one() = choose one (first choice is preselected), any() = optional extras.
   Items without options are added to the order with a single tap.
   Shared add-ons live in the price book X, so the same extra costs the same at every stall. */
const ch = (id, name, price = 0) => ({ id, name, price });
const one = (id, label, choices) => ({ id, label, multi: false, choices });
const any = (id, label, choices) => ({ id, label, multi: true, choices });
const food = (name, price, desc, opts = []) => ({ name, price, desc, opts });
const size = up => one('size', 'Size', [ch('reg', 'Regular'), ch('lrg', 'Large', up)]);

const X = {
  rice: ch('xrice', 'Extra rice', 15),
  garlic: ch('xgarlic', 'Extra garlic rice', 25),
  egg: ch('fegg', 'Fried egg', 15),
  xegg: ch('xegg', 'Extra egg', 15),
  boiled: ch('begg', 'Hard-boiled egg', 15),
  atchara: ch('atchara', 'Atchara', 10),
  bagoong: ch('bagoong', 'Extra bagoong', 10),
  chicharon: ch('chicharon', 'Chicharon', 15),
  tokwa: ch('tokwa', 'Fried tokwa', 15),
  lumpia: ch('lumpia', 'Lumpiang Shanghai (3 pcs)', 30),
  pandesal: ch('pandesal', 'Pandesal (3 pcs)', 15),
  puto: ch('puto', 'Puto (3 pcs)', 25),
  puso: ch('puso', 'Puso (hanging rice)', 10),
  flan: ch('flan', 'Leche flan slice', 20),
  ube: ch('ube', 'Ube halaya', 20),
  scoop: ch('scoop', 'Ice cream scoop', 25)
};
const VINEGAR = ch('suka', 'Spiced vinegar');
const KETCHUP = ch('ketchup', 'Banana ketchup');
const TOYO = ch('toyo', 'Soy sauce and calamansi');

const RICE = one('rice', 'Rice', [ch('plain', 'Plain rice'), ch('garlic', 'Garlic rice', 10)]);
const SWEET = one('sweet', 'Sweetness', [ch('100', '100% sugar'), ch('50', '50% sugar'), ch('25', '25% sugar')]);
const dip = (...choices) => one('dip', 'Dipping sauce', choices);
const meal = (extras, ...mid) => [RICE, ...mid, any('extra', 'Extras', extras)];
const silog = (...mid) => [
  one('egg', 'Egg', [ch('sunny', 'Sunny side up'), ch('scram', 'Scrambled'), ch('hard', 'Hard-fried')]),
  ...mid,
  any('extra', 'Extras', [X.garlic, X.xegg, X.atchara])
];
const STICK = [dip(VINEGAR, ch('sili', 'Extra spicy vinegar')), any('extra', 'Extras', [X.puso])];
const pancit = (...extras) => [size(25), any('extra', 'Extras', extras)];
const bowl = (...tops) => [size(20), any('top', 'Toppings', tops)];
const SABAW = [any('extra', 'Extras', [X.rice])];
const FISH_SAUCE = [one('sauce', 'Sauce', [ch('sweet', 'Sweet sauce'), ch('spicy', 'Spicy sauce'), ch('both', 'Sweet and spicy')])];
const KWEK_SAUCE = [one('sauce', 'Sauce', [ch('suka', 'Spiced vinegar'), ch('sweet', 'Sweet sauce'), ch('both', 'Sweet and spicy')])];

const DATA = {
  chips: ['All', 'Meals', 'Grilled', 'Soups', 'Snacks', 'Drinks', 'Desserts'],
  stalls: [
    {
      id: 1, code: 'HL', name: 'Hapag Lokal', cat: 'Rice Meals', tags: ['Meals'], prep: '8–12',
      desc: 'Home-style ulam and rice meals',
      cats: [
        { name: 'Karne at Manok', items: [
          food('Chicken Adobo', 85, 'Chicken simmered in soy sauce, vinegar and garlic. Served with rice.', meal([X.rice, X.egg, X.atchara])),
          food('Bistek Tagalog', 110, 'Beef slices braised in soy sauce and calamansi with onion rings. Served with rice.', meal([X.rice, ch('onion', 'Extra onion rings', 10)])),
          food('Giniling na Baboy', 80, 'Ground pork sautéed with tomato, potatoes and carrots. Served with rice.', meal([X.rice, X.egg])),
          food('Dinuguan', 85, 'Pork stewed in a savory sauce of pork blood, vinegar and chili. Served with rice.', meal([X.rice, X.puto]))
        ] },
        { name: 'Gulay at Isda', items: [
          food('Pinakbet', 70, 'Squash, string beans, eggplant and okra simmered with pork and shrimp paste. Served with rice.', meal([X.rice, X.bagoong])),
          food('Ginisang Munggo', 65, 'Mung bean stew sautéed with garlic, tomato and malunggay. Served with rice.', meal([X.rice, X.chicharon])),
          food('Daing na Bangus', 90, 'Milkfish marinated in vinegar and garlic, fried crisp. Served with rice.', meal([X.rice, X.atchara], dip(VINEGAR, TOYO))),
          food('Tortang Talong', 65, 'Grilled eggplant dipped in egg and pan-fried. Served with rice.', meal([X.rice], dip(KETCHUP, VINEGAR)))
        ] },
        { name: 'Kanin at Dagdag', items: [
          food('Plain Rice', 15, 'One cup of steamed rice.'),
          food('Garlic Rice', 25, 'One cup of rice fried with toasted garlic.'),
          food('Fried Egg', 15, 'One egg, fried to order.'),
          food('Atchara', 10, 'Pickled green papaya.')
        ] }
      ]
    },
    {
      id: 2, code: 'TM', name: 'Timplado', cat: 'Grilled and Silog', tags: ['Meals', 'Grilled'], prep: '10–15',
      desc: 'Silog plates and charcoal-grilled favorites',
      cats: [
        { name: 'Silog', items: [
          food('Tapsilog', 95, 'Marinated beef tapa, garlic rice and egg.', silog(dip(VINEGAR, KETCHUP))),
          food('Tosilog', 85, 'Sweet-cured pork tocino, garlic rice and egg.', silog()),
          food('Longsilog', 80, 'Garlicky pork longganisa, garlic rice and egg.', silog(dip(VINEGAR, KETCHUP))),
          food('Bangsilog', 90, 'Fried boneless bangus, garlic rice and egg.', silog(dip(VINEGAR, TOYO)))
        ] },
        { name: 'Inasal at Ihaw', items: [
          food('Chicken Inasal', 99, 'Bacolod-style chicken marinated in lemongrass, calamansi and annatto, grilled over charcoal. Served with rice.',
            [one('cut', 'Cut', [ch('paa', 'Paa (leg)'), ch('pecho', 'Pecho (breast)', 10)]), ...meal([X.rice, X.atchara], dip(ch('sinamak', 'Sinamak (spiced vinegar)'), TOYO))]),
          food('Inihaw na Liempo', 105, 'Pork belly marinated in soy sauce, calamansi and garlic, grilled over charcoal. Served with rice.', meal([X.rice, X.atchara], dip(TOYO, VINEGAR))),
          food('Pork Sisig', 105, 'Chopped grilled pork with onion, chili and calamansi, served sizzling. Served with rice.', meal([ch('eggtop', 'Egg on top', 15), X.rice])),
          food('Inihaw na Bangus', 125, 'Milkfish stuffed with tomato and onion, grilled over charcoal. Served with rice.', meal([X.rice, X.atchara], dip(VINEGAR, TOYO)))
        ] },
        { name: 'Barbecue at Isaw', items: [
          food('Pork BBQ Stick', 30, 'Marinated pork skewer with a sweet-savory glaze, grilled over charcoal.', STICK),
          food('Chicken Isaw', 20, 'Chicken intestine skewer, boiled then grilled.', STICK),
          food('Adidas', 25, 'Grilled chicken feet on a stick, known on the street as adidas.', STICK)
        ] }
      ]
    },
    {
      id: 3, code: 'PG', name: 'Piging', cat: 'Fiesta Meals', tags: ['Meals'], prep: '10–15',
      desc: 'Fiesta classics, pancit and handaan favorites',
      cats: [
        { name: 'Handaan Specials', items: [
          food('Kare-Kare', 135, 'Beef and vegetables in a thick peanut sauce, with shrimp paste on the side. Served with rice.', meal([X.rice, X.bagoong])),
          food('Lechon Kawali', 115, 'Deep-fried crispy pork belly with liver sauce. Served with rice.', meal([X.rice, X.atchara], dip(ch('lechon', 'Lechon sauce'), VINEGAR))),
          food('Beef Kaldereta', 120, 'Beef braised in tomato and liver sauce with potatoes, carrots and bell peppers. Served with rice.',
            meal([X.rice], one('heat', 'Spice level', [ch('mild', 'Mild'), ch('hot', 'Spicy')]))),
          food('Pork Menudo', 95, 'Diced pork and liver stewed in tomato sauce with potatoes, carrots and garbanzos. Served with rice.', meal([X.rice]))
        ] },
        { name: 'Pancit at Lumpia', items: [
          food('Pancit Palabok', 80, 'Rice noodles in a shrimp-annatto sauce, topped with egg, chicharon and spring onion.', pancit(X.chicharon, X.lumpia, X.pandesal)),
          food('Pancit Bihon', 65, 'Stir-fried rice noodles with chicken, pork and vegetables.', pancit(X.boiled, X.lumpia, X.pandesal)),
          food('Pancit Canton', 70, 'Stir-fried egg noodles with pork, shrimp and vegetables.', pancit(X.boiled, X.lumpia, X.pandesal)),
          food('Lumpiang Shanghai (3 pcs)', 30, 'Crispy spring rolls filled with seasoned ground pork.', [dip(ch('sweetchili', 'Sweet chili sauce'), KETCHUP)])
        ] },
        { name: 'Dagdag sa Handaan', items: [
          food('Embutido (2 slices)', 45, 'Steamed pork loaf with carrots, raisins and egg.'),
          food('Macaroni Salad', 40, 'Chilled macaroni with chicken, pineapple and cheese in a sweet creamy dressing.'),
          food('Leche Flan', 45, 'Creamy caramel custard made with egg yolks and condensed milk.')
        ] }
      ]
    },
    {
      id: 4, code: 'HH', name: 'Hain at Hapag', cat: 'Soups and Noodles', tags: ['Meals', 'Soups'], prep: '8–12',
      desc: 'Warm lugaw, soups and noodle bowls',
      cats: [
        { name: 'Lugaw at Goto', items: [
          food('Arroz Caldo', 60, 'Chicken rice porridge with ginger, toasted garlic and spring onion.', bowl(X.boiled, X.chicharon)),
          food('Goto', 70, 'Rice porridge with beef tripe and ginger, topped with toasted garlic.', bowl(X.boiled, X.tokwa)),
          food("Lugaw with Tokwa't Baboy", 75, 'Plain rice porridge served with fried tofu and boiled pork in soy-vinegar sauce.', bowl(X.boiled, X.chicharon))
        ] },
        { name: 'Sabaw', items: [
          food('Pork Sinigang', 95, 'Pork in a sour tamarind broth with kangkong, radish and string beans. Served with rice.', SABAW),
          food('Chicken Tinola', 90, 'Chicken in a ginger broth with green papaya and chili leaves. Served with rice.', SABAW),
          food('Beef Nilaga', 110, 'Beef boiled with potatoes, cabbage and corn in a clear broth. Served with rice.', SABAW)
        ] },
        { name: 'Mami at Lomi', items: [
          food('Beef Mami', 75, 'Egg noodles in a savory beef broth with tender beef and spring onion.', bowl(X.boiled, X.pandesal)),
          food('Pork Lomi', 80, 'Thick egg noodles in a rich, starchy broth with pork, liver, egg and vegetables.', bowl(X.boiled, X.pandesal)),
          food('La Paz Batchoy', 85, 'Egg noodles in pork broth topped with pork, liver, chicharon and fried garlic.', bowl(X.chicharon, X.pandesal))
        ] }
      ]
    },
    {
      id: 5, code: 'LA', name: 'Lasang Atin', cat: 'Merienda', tags: ['Snacks'], prep: '5–8',
      desc: 'Street-style merienda and kakanin',
      cats: [
        { name: 'Street Food', items: [
          food('Fishball (10 pcs)', 20, 'Deep-fried fish balls on sticks.', FISH_SAUCE),
          food('Kikiam (5 pcs)', 25, 'Fried fish-and-pork rolls.', FISH_SAUCE),
          food('Kwek-Kwek (5 pcs)', 30, 'Quail eggs coated in orange batter and deep-fried.', KWEK_SAUCE)
        ] },
        { name: 'Minatamis na Prito', items: [
          food('Banana Cue', 25, 'Saba bananas deep-fried in caramelized brown sugar, served on a stick.'),
          food('Camote Cue', 20, 'Sweet potato fried in caramelized brown sugar, served on a stick.'),
          food('Turon', 25, 'Saba banana and langka rolled in a crisp wrapper and caramelized.'),
          food('Maruya', 25, 'Banana fritters fried golden and dusted with sugar.')
        ] },
        { name: 'Kakanin', items: [
          food('Puto (3 pcs)', 25, 'Soft steamed rice cakes.', [one('variety', 'Variety', [ch('plain', 'Plain'), ch('cheese', 'With cheese', 10)])]),
          food('Kutsinta (3 pcs)', 25, 'Chewy brown rice cakes topped with grated coconut.'),
          food('Biko', 30, 'Sticky rice cake with a coconut caramel topping.'),
          food('Sapin-Sapin', 35, 'Layered sticky rice cake made with coconut milk, topped with latik.')
        ] },
        { name: 'Tinapay', items: [
          food('Pandesal (3 pcs)', 15, 'Soft, freshly baked bread rolls.'),
          food('Pandesal Sandwich', 35, 'Warm pandesal with your choice of filling.',
            [one('fill', 'Filling', [ch('egg', 'Scrambled egg'), ch('cheese', 'Cheese'), ch('tuna', 'Tuna', 10), ch('corned', 'Corned beef', 15)])]),
          food('Spanish Bread (2 pcs)', 25, 'Soft rolled bread with a buttery, sugary filling.'),
          food('Ensaymada', 30, 'Soft buttered bread topped with sugar and grated cheese.')
        ] }
      ]
    },
    {
      id: 6, code: 'SS', name: 'Salo-Salo', cat: 'Drinks and Desserts', tags: ['Drinks', 'Desserts'], prep: '4–7',
      desc: 'Halo-halo, pampalamig and sweet treats',
      cats: [
        { name: 'Halo-Halo at Yelo', items: [
          food('Halo-Halo Special', 85, 'Shaved ice with sweet beans, nata, kaong, macapuno, ube halaya, leche flan and milk.',
            [size(25), any('top', 'Extra toppings', [X.flan, X.ube, X.scoop])]),
          food('Mais con Yelo', 50, 'Sweet corn, shaved ice and milk.', [size(20), any('top', 'Extra toppings', [X.flan, X.scoop])]),
          food('Saging con Yelo', 50, 'Sweet saba banana, shaved ice and milk.', [size(20)])
        ] },
        { name: 'Panghimagas', items: [
          food('Buko Pandan', 55, 'Young coconut strips and pandan jelly in sweet cream.', [size(20)]),
          food('Maja Blanca', 35, 'Coconut milk pudding with sweet corn and latik.'),
          food('Cassava Cake', 40, 'Baked grated cassava with a creamy custard top.'),
          food('Ube Halaya', 40, 'Sweet purple yam spread, served in a cup.')
        ] },
        { name: 'Pampalamig', items: [
          food("Sago't Gulaman", 30, 'Brown sugar syrup drink with sago pearls and gulaman jelly.',
            [size(10), any('add', 'Add-ons', [ch('sago', 'Extra sago', 10), ch('gulaman', 'Extra gulaman', 10)])]),
          food('Buko Juice', 40, 'Fresh coconut water with strips of young coconut.', [size(15)]),
          food('Calamansi Juice', 35, 'Freshly squeezed calamansi, served cold.', [size(10), SWEET]),
          food('Melon Juice', 35, 'Sweet melon drink with shredded melon.', [size(10), SWEET]),
          food('Bottled Water', 20, '500 ml purified drinking water.')
        ] },
        { name: 'Kape at Tsaa', items: [
          food('Kapeng Barako', 45, 'Strong brewed Batangas-style coffee.',
            [one('temp', 'Serving', [ch('hot', 'Hot'), ch('iced', 'Iced')]), size(10), SWEET, any('add', 'Add-ons', [ch('milk', 'Add milk', 10)])]),
          food('Tsokolate', 50, 'Hot chocolate made from tablea.', [size(10), SWEET]),
          food('Salabat', 30, 'Hot ginger tea.', [SWEET]),
          food('Iced Tea', 30, 'Lemon iced tea.', [size(10), SWEET])
        ] }
      ]
    }
  ]
};

// Each stall's illustrated icon: palayok, grill, lechon, bowl, bilao, halo-halo.
const STALL_ICON_KEY = { 1: 'hapag', 2: 'timplado', 3: 'piging', 4: 'hain', 5: 'lasang', 6: 'salo' };
DATA.stalls.forEach(st => { st.icon = stallIcon[STALL_ICON_KEY[st.id]]; });

DATA.items = [];
DATA.stalls.forEach(s => s.cats.forEach((c, ci) => c.items.forEach((it, ii) => {
  Object.assign(it, { id: `${s.id}-${ci}-${ii}`, stallId: s.id, cat: c.name });
  DATA.items.push(it);
})));

const HERO_ART = `<svg class="hero-art" viewBox="0 0 1080 1084" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Illustration of the PUP campus at sunset beside the lagoon" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="sky"><rect x="-12" y="0" width="1104" height="612"/></clipPath><g id="arch"><g fill="#8a1318" opacity=".85"><rect x="888" y="402" width="66" height="60"/><rect x="954" y="420" width="54" height="42"/><rect x="930" y="384" width="18" height="18"/></g><g shape-rendering="crispEdges"><path d="M-18 420h24v7h-24zM-36 426h60v7h-60zM-48 432h84v7h-84zM-54 438h96v7h-96zM-60 444h108v7h-108zM-66 450h120v7h-120zM-66 456h120v7h-120zM-72 462h132v7h-132zM-72 468h150v7h-150zM1038 468h42v7h-42zM-72 474h156v7h-156zM1026 474h66v7h-66zM-78 480h168v7h-168zM1020 480h78v7h-78zM-78 486h174v7h-174zM1014 486h90v7h-90zM-78 492h174v7h-174zM1014 492h96v7h-96zM-78 498h180v7h-180zM1008 498h102v7h-102zM-72 504h174v7h-174zM1008 504h102v7h-102zM-72 510h174v7h-174zM1008 510h108v7h-108zM-72 516h174v7h-174zM366 516h36v7h-36zM1008 516h108v7h-108zM-66 522h168v7h-168zM360 522h48v7h-48zM996 522h120v7h-120zM-66 528h168v7h-168zM348 528h72v7h-72zM990 528h120v7h-120zM-60 534h162v7h-162zM348 534h84v7h-84zM990 534h120v7h-120zM-54 540h156v7h-156zM342 540h102v7h-102zM984 540h126v7h-126zM-48 546h144v7h-144zM342 546h108v7h-108zM984 546h120v7h-120zM-36 552h126v7h-126zM342 552h114v7h-114zM984 552h120v7h-120zM-30 558h114v7h-114zM342 558h114v7h-114zM984 558h114v7h-114zM-36 564h114v7h-114zM342 564h114v7h-114zM984 564h102v7h-102zM-36 570h102v7h-102zM342 570h114v7h-114zM990 570h78v7h-78zM-36 576h84v7h-84zM342 576h114v7h-114zM990 576h66v7h-66zM-42 582h90v7h-90zM348 582h108v7h-108zM996 582h54v7h-54zM-42 588h90v7h-90zM354 588h96v7h-96zM1002 588h42v7h-42zM-42 594h90v7h-90zM360 594h90v7h-90zM-36 600h84v7h-84zM372 600h72v7h-72zM-36 606h78v7h-78zM414 606h12v7h-12zM-30 612h72v7h-72zM-30 618h66v7h-66zM-18 624h48v7h-48zM-6 630h18v7h-18z" fill="#5c0d14"/><path d="M-12 420h6v7h-6zM0 420h6v7h-6zM-36 426h6v7h-6zM-24 426h12v7h-12zM12 426h6v7h-6zM-48 432h6v7h-6zM6 432h6v7h-6zM24 432h6v7h-6zM-42 438h6v7h-6zM30 438h12v7h-12zM-60 444h6v7h-6zM-24 444h6v7h-6zM12 444h6v7h-6zM48 450h6v7h-6zM-66 456h6v7h-6zM-72 462h6v7h-6zM-60 462h6v7h-6zM48 468h18v7h-18zM72 468h6v7h-6zM1044 468h6v7h-6zM1056 468h6v7h-6zM1068 468h6v7h-6zM1032 474h12v7h-12zM1062 474h6v7h-6zM1080 474h6v7h-6zM78 480h12v7h-12zM1020 480h6v7h-6zM1086 480h12v7h-12zM1056 486h6v7h-6zM1014 492h6v7h-6zM1104 492h6v7h-6zM84 498h6v7h-6zM96 498h6v7h-6zM1008 498h6v7h-6zM1020 498h6v7h-6zM1092 498h6v7h-6zM372 516h6v7h-6zM384 516h6v7h-6zM396 516h6v7h-6zM1110 516h6v7h-6zM360 522h12v7h-12zM390 522h6v7h-6zM996 522h6v7h-6zM348 528h6v7h-6zM408 528h6v7h-6zM372 534h6v7h-6zM414 534h12v7h-12zM990 534h6v7h-6zM432 540h6v7h-6zM984 540h6v7h-6zM342 546h6v7h-6zM408 546h6v7h-6zM438 546h12v7h-12zM984 558h6v7h-6zM444 564h6v7h-6z" fill="#7d1218"/><path d="M-30 414h36v7h-36zM-42 420h60v7h-60zM-48 426h78v7h-78zM-54 432h90v7h-90zM-60 438h96v7h-96zM-60 444h102v7h-102zM-66 450h108v7h-108zM-66 456h108v7h-108zM-66 462h114v7h-114zM-66 468h114v7h-114zM-66 474h114v7h-114zM-66 480h108v7h-108zM-60 486h108v7h-108zM-60 492h114v7h-114zM-54 498h114v7h-114zM-54 504h120v7h-120zM-48 510h114v7h-114zM-48 516h120v7h-120zM-54 522h126v7h-126zM-54 528h126v7h-126zM384 528h30v7h-30zM1050 528h36v7h-36zM-54 534h126v7h-126zM378 534h48v7h-48zM1038 534h60v7h-60zM-54 540h126v7h-126zM354 540h72v7h-72zM1032 540h72v7h-72zM-48 546h120v7h-120zM348 546h84v7h-84zM1026 546h84v7h-84zM-48 552h126v7h-126zM342 552h90v7h-90zM1026 552h84v7h-84zM-48 558h126v7h-126zM336 558h96v7h-96zM1026 558h84v7h-84zM-42 564h120v7h-120zM336 564h102v7h-102zM1020 564h96v7h-96zM-42 570h120v7h-120zM330 570h114v7h-114zM1020 570h96v7h-96zM-36 576h114v7h-114zM330 576h120v7h-120zM1020 576h96v7h-96zM-30 582h108v7h-108zM330 582h126v7h-126zM1026 582h84v7h-84zM-36 588h108v7h-108zM336 588h120v7h-120zM1026 588h84v7h-84zM-36 594h108v7h-108zM336 594h120v7h-120zM1032 594h72v7h-72zM-36 600h102v7h-102zM342 600h108v7h-108zM1032 600h72v7h-72zM-30 606h84v7h-84zM342 606h108v7h-108zM1038 606h60v7h-60zM-30 612h72v7h-72zM354 612h36v7h-36zM408 612h36v7h-36zM1050 612h36v7h-36zM-24 618h60v7h-60zM-24 624h60v7h-60zM-12 630h36v7h-36z" fill="#4a0b12"/><path d="M-24 414h6v7h-6zM-12 414h6v7h-6zM0 414h6v7h-6zM-36 420h6v7h-6zM-18 420h6v7h-6zM12 420h6v7h-6zM-48 426h12v7h-12zM6 426h6v7h-6zM24 426h6v7h-6zM-24 432h6v7h-6zM-60 438h6v7h-6zM12 438h6v7h-6zM30 438h6v7h-6zM36 444h6v7h-6zM-66 456h12v7h-12zM48 492h6v7h-6zM54 504h12v7h-12zM48 510h6v7h-6zM384 528h6v7h-6zM396 528h6v7h-6zM408 528h6v7h-6zM1056 528h6v7h-6zM1068 528h6v7h-6zM1080 528h6v7h-6zM390 534h6v7h-6zM420 534h6v7h-6zM1044 534h6v7h-6zM1062 534h6v7h-6zM1092 534h6v7h-6zM360 540h6v7h-6zM372 540h6v7h-6zM414 540h6v7h-6zM1032 540h12v7h-12zM1086 540h6v7h-6zM348 546h6v7h-6zM366 546h6v7h-6zM408 546h6v7h-6zM1056 546h6v7h-6zM1104 546h6v7h-6zM72 552h6v7h-6zM1092 552h6v7h-6zM336 558h12v7h-12zM372 558h6v7h-6zM432 564h6v7h-6zM1020 564h6v7h-6zM1110 570h6v7h-6zM336 576h6v7h-6zM438 576h12v7h-12zM444 594h6v7h-6z" fill="#6a0f16"/></g><g fill="#5a0d14"><rect x="444" y="582" width="36" height="30"/><rect x="486" y="566" width="24" height="46"/><rect x="516" y="588" width="30" height="24"/><rect x="552" y="574" width="30" height="38"/><rect x="588" y="584" width="26" height="28"/></g><g fill="#e8b53e" opacity=".75"><rect x="452" y="592" width="4" height="4"/><rect x="464" y="600" width="4" height="4"/><rect x="492" y="578" width="4" height="4"/><rect x="498" y="598" width="4" height="4"/><rect x="560" y="586" width="4" height="4"/><rect x="572" y="602" width="4" height="4"/><rect x="596" y="596" width="4" height="4"/></g><rect x="54" y="294" width="84" height="300" fill="#f4e7c4"/><rect x="54" y="510" width="84" height="12" fill="url(#d25_ecd08c)"/><rect x="54" y="522" width="84" height="12" fill="url(#d50_ecd08c)"/><rect x="54" y="534" width="84" height="12" fill="url(#d75_ecd08c)"/><rect x="54" y="546" width="84" height="48" fill="#ecd08c"/><rect x="108" y="294" width="12" height="300" fill="url(#d50_dcc48f)"/><rect x="120" y="294" width="18" height="300" fill="#dcc48f"/><rect x="120" y="546" width="18" height="48" fill="#dcbf80"/><rect x="50" y="282" width="92" height="12" fill="#f4e7c4"/><rect x="50" y="282" width="92" height="3" fill="#fff6dc"/><rect x="50" y="291" width="92" height="3" fill="#c9a965"/><g fill="none" stroke="#e8b53e" stroke-width="2.5" stroke-linejoin="miter"><rect x="54" y="294" width="84" height="300"/><path d="M50 282h92M54 306h84"/></g><g fill="none" stroke="#c98f2a" stroke-width="1.5" opacity=".9"><path d="M66 306V594M126 306V594"/><path d="M54 372h84M54 438h84M54 504h84" stroke-dasharray="3 5" opacity=".7"/></g><rect x="156" y="294" width="84" height="300" fill="#f4e7c4"/><rect x="156" y="510" width="84" height="12" fill="url(#d25_ecd08c)"/><rect x="156" y="522" width="84" height="12" fill="url(#d50_ecd08c)"/><rect x="156" y="534" width="84" height="12" fill="url(#d75_ecd08c)"/><rect x="156" y="546" width="84" height="48" fill="#ecd08c"/><rect x="210" y="294" width="12" height="300" fill="url(#d50_dcc48f)"/><rect x="222" y="294" width="18" height="300" fill="#dcc48f"/><rect x="222" y="546" width="18" height="48" fill="#dcbf80"/><rect x="152" y="282" width="92" height="12" fill="#f4e7c4"/><rect x="152" y="282" width="92" height="3" fill="#fff6dc"/><rect x="152" y="291" width="92" height="3" fill="#c9a965"/><g fill="none" stroke="#e8b53e" stroke-width="2.5" stroke-linejoin="miter"><rect x="156" y="294" width="84" height="300"/><path d="M152 282h92M156 306h84"/></g><g fill="none" stroke="#c98f2a" stroke-width="1.5" opacity=".9"><path d="M168 306V594M228 306V594"/><path d="M156 372h84M156 438h84M156 504h84" stroke-dasharray="3 5" opacity=".7"/></g><rect x="258" y="294" width="84" height="300" fill="#f4e7c4"/><rect x="258" y="510" width="84" height="12" fill="url(#d25_ecd08c)"/><rect x="258" y="522" width="84" height="12" fill="url(#d50_ecd08c)"/><rect x="258" y="534" width="84" height="12" fill="url(#d75_ecd08c)"/><rect x="258" y="546" width="84" height="48" fill="#ecd08c"/><rect x="312" y="294" width="12" height="300" fill="url(#d50_dcc48f)"/><rect x="324" y="294" width="18" height="300" fill="#dcc48f"/><rect x="324" y="546" width="18" height="48" fill="#dcbf80"/><rect x="254" y="282" width="92" height="12" fill="#f4e7c4"/><rect x="254" y="282" width="92" height="3" fill="#fff6dc"/><rect x="254" y="291" width="92" height="3" fill="#c9a965"/><g fill="none" stroke="#e8b53e" stroke-width="2.5" stroke-linejoin="miter"><rect x="258" y="294" width="84" height="300"/><path d="M254 282h92M258 306h84"/></g><g fill="none" stroke="#c98f2a" stroke-width="1.5" opacity=".9"><path d="M270 306V594M330 306V594"/><path d="M258 372h84M258 438h84M258 504h84" stroke-dasharray="3 5" opacity=".7"/></g><rect x="36" y="594" width="318" height="18" fill="#e8b53e"/><rect x="36" y="594" width="318" height="3" fill="#fbe29a"/><rect x="48" y="588" width="294" height="6" fill="#dcc48f"/><path d="M48 588h294" stroke="#e8b53e" stroke-width="2"/><rect x="900" y="420" width="120" height="36" fill="#86111a"/><rect x="894" y="414" width="132" height="8" fill="#f4e7c4"/><path d="M894 422h132" stroke="#e8b53e" stroke-width="2"/><path d="M912 436h96" stroke="#f4e7c4" stroke-width="3" stroke-dasharray="9 9" opacity=".55"/><rect x="648" y="456" width="396" height="138" fill="#86111a"/><rect x="648" y="456" width="96" height="138" fill="url(#d25_5e0b12)"/><rect x="648" y="468" width="396" height="3" fill="#f4e7c4" opacity=".9"/><g fill="#5e0b12"><rect x="684" y="477" width="12" height="12"/><rect x="708" y="477" width="12" height="12"/><rect x="732" y="477" width="12" height="12"/><rect x="756" y="477" width="12" height="12"/><rect x="780" y="477" width="12" height="12"/><rect x="804" y="477" width="12" height="12"/><rect x="828" y="477" width="12" height="12"/><rect x="852" y="477" width="12" height="12"/><rect x="876" y="477" width="12" height="12"/><rect x="900" y="477" width="12" height="12"/><rect x="948" y="477" width="12" height="12"/><rect x="972" y="477" width="12" height="12"/><rect x="996" y="477" width="12" height="12"/><rect x="1020" y="477" width="12" height="12"/></g><g fill="#f6e6b8"><rect x="660" y="477" width="12" height="12"/><rect x="924" y="477" width="12" height="12"/></g><rect x="648" y="498" width="396" height="3" fill="#f4e7c4" opacity=".9"/><g fill="#5e0b12"><rect x="660" y="507" width="12" height="12"/><rect x="684" y="507" width="12" height="12"/><rect x="708" y="507" width="12" height="12"/><rect x="732" y="507" width="12" height="12"/><rect x="756" y="507" width="12" height="12"/><rect x="780" y="507" width="12" height="12"/><rect x="828" y="507" width="12" height="12"/><rect x="852" y="507" width="12" height="12"/><rect x="876" y="507" width="12" height="12"/><rect x="900" y="507" width="12" height="12"/><rect x="924" y="507" width="12" height="12"/><rect x="948" y="507" width="12" height="12"/><rect x="972" y="507" width="12" height="12"/><rect x="996" y="507" width="12" height="12"/><rect x="1020" y="507" width="12" height="12"/></g><g fill="#f6e6b8"><rect x="804" y="507" width="12" height="12"/></g><rect x="648" y="528" width="396" height="3" fill="#f4e7c4" opacity=".9"/><g fill="#5e0b12"><rect x="660" y="537" width="12" height="12"/><rect x="708" y="537" width="12" height="12"/><rect x="732" y="537" width="12" height="12"/><rect x="756" y="537" width="12" height="12"/><rect x="780" y="537" width="12" height="12"/><rect x="804" y="537" width="12" height="12"/><rect x="828" y="537" width="12" height="12"/><rect x="852" y="537" width="12" height="12"/><rect x="876" y="537" width="12" height="12"/><rect x="900" y="537" width="12" height="12"/><rect x="924" y="537" width="12" height="12"/><rect x="972" y="537" width="12" height="12"/><rect x="996" y="537" width="12" height="12"/><rect x="1020" y="537" width="12" height="12"/></g><g fill="#f6e6b8"><rect x="684" y="537" width="12" height="12"/><rect x="948" y="537" width="12" height="12"/></g><rect x="648" y="558" width="396" height="3" fill="#f4e7c4" opacity=".9"/><g fill="#5e0b12"><rect x="660" y="567" width="12" height="12"/><rect x="684" y="567" width="12" height="12"/><rect x="708" y="567" width="12" height="12"/><rect x="732" y="567" width="12" height="12"/><rect x="756" y="567" width="12" height="12"/><rect x="780" y="567" width="12" height="12"/><rect x="804" y="567" width="12" height="12"/><rect x="852" y="567" width="12" height="12"/><rect x="876" y="567" width="12" height="12"/><rect x="900" y="567" width="12" height="12"/><rect x="924" y="567" width="12" height="12"/><rect x="948" y="567" width="12" height="12"/><rect x="972" y="567" width="12" height="12"/><rect x="996" y="567" width="12" height="12"/><rect x="1020" y="567" width="12" height="12"/></g><g fill="#f6e6b8"><rect x="828" y="567" width="12" height="12"/></g><g stroke="#f4e7c4" stroke-width="3" opacity=".9"><path d="M654 468V568"/><path d="M750 468V568"/><path d="M846 468V568"/><path d="M942 468V568"/><path d="M1038 468V568"/></g><rect x="648" y="568" width="396" height="26" fill="#5e0b12"/><rect x="654" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="666" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="678" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="690" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="702" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="714" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="726" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="738" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="750" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="762" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="774" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="786" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="798" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="810" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="822" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="834" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="846" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="858" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="870" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="882" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="894" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="906" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="918" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="930" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="942" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="954" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="966" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="978" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="990" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="1002" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="1014" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="1026" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="1038" y="568" width="3" height="26" fill="#f4e7c4" opacity=".7"/><rect x="636" y="444" width="420" height="12" fill="#f4e7c4"/><rect x="636" y="444" width="420" height="3" fill="#fff6dc"/><rect x="636" y="453" width="420" height="3" fill="#c9a965"/><path d="M636 456h420" stroke="#e8b53e" stroke-width="2.5"/><rect x="636" y="594" width="420" height="18" fill="#e8b53e"/><rect x="636" y="594" width="420" height="3" fill="#fbe29a"/><rect x="648" y="456" width="396" height="138" fill="none" stroke="#e8b53e" stroke-width="2"/><path d="M729 594L733 252L744 198L755 252L759 594z" fill="#f4e7c4"/><path d="M744 198L755 252L759 594H744z" fill="#dcc48f"/><path d="M744 198L755 252L759 594H744z" fill="url(#d50_c9a965)"/><g fill="none" stroke="#e8b53e" stroke-width="2.5" stroke-linejoin="miter"><path d="M729 594L733 252L744 198L755 252L759 594z"/><path d="M733 252H755"/></g><g stroke="#c98f2a" stroke-width="1.5" opacity=".85"><path d="M730 282h28"/><path d="M730 312h28"/><path d="M730 342h28"/><path d="M730 372h28"/><path d="M730 402h28"/><path d="M730 432h28"/><path d="M730 462h28"/><path d="M730 492h28"/><path d="M730 522h28"/><path d="M730 552h28"/><path d="M730 582h28"/></g><path d="M744 198V594" stroke="#c98f2a" stroke-width="1.5" opacity=".7"/><rect x="741" y="189" width="6" height="6" fill="#ffe08a"/><rect x="690" y="588" width="108" height="6" fill="#dcc48f"/><rect x="672" y="594" width="144" height="6" fill="#f4e7c4"/><rect x="654" y="600" width="180" height="12" fill="#e8b53e"/><path d="M672 594h144M690 588h108" stroke="#e8b53e" stroke-width="2"/><g fill="#ffe08a"><rect x="372" y="600" width="3" height="3"/><rect x="402" y="600" width="3" height="3"/><rect x="438" y="600" width="3" height="3"/><rect x="612" y="600" width="3" height="3"/><rect x="636" y="600" width="3" height="3"/><rect x="672" y="600" width="3" height="3"/><rect x="702" y="600" width="3" height="3"/><rect x="786" y="600" width="3" height="3"/><rect x="830" y="600" width="3" height="3"/><rect x="872" y="600" width="3" height="3"/><rect x="920" y="600" width="3" height="3"/><rect x="968" y="600" width="3" height="3"/><rect x="1016" y="600" width="3" height="3"/><rect x="1056" y="600" width="3" height="3"/></g></g><clipPath id="wclip"><rect x="-12" y="612" width="1104" height="272"/></clipPath><clipPath id="rw0"><rect x="-12" y="612" width="1104" height="6"/></clipPath><clipPath id="rw1"><rect x="-12" y="618" width="1104" height="6"/></clipPath><clipPath id="rw2"><rect x="-12" y="624" width="1104" height="6"/></clipPath><clipPath id="rw3"><rect x="-12" y="630" width="1104" height="6"/></clipPath><clipPath id="rw4"><rect x="-12" y="636" width="1104" height="6"/></clipPath><clipPath id="rw5"><rect x="-12" y="642" width="1104" height="6"/></clipPath><clipPath id="rw6"><rect x="-12" y="648" width="1104" height="6"/></clipPath><clipPath id="rw7"><rect x="-12" y="654" width="1104" height="6"/></clipPath><clipPath id="rw8"><rect x="-12" y="660" width="1104" height="6"/></clipPath><clipPath id="rw9"><rect x="-12" y="666" width="1104" height="6"/></clipPath><clipPath id="rw10"><rect x="-12" y="672" width="1104" height="6"/></clipPath><clipPath id="rw11"><rect x="-12" y="678" width="1104" height="6"/></clipPath><clipPath id="rw12"><rect x="-12" y="684" width="1104" height="6"/></clipPath><clipPath id="rw13"><rect x="-12" y="690" width="1104" height="3"/></clipPath><clipPath id="rw14"><rect x="-12" y="696" width="1104" height="6"/></clipPath><clipPath id="rw15"><rect x="-12" y="702" width="1104" height="6"/></clipPath><clipPath id="rw16"><rect x="-12" y="708" width="1104" height="6"/></clipPath><clipPath id="rw17"><rect x="-12" y="714" width="1104" height="6"/></clipPath><clipPath id="rw18"><rect x="-12" y="720" width="1104" height="3"/></clipPath><clipPath id="rw19"><rect x="-12" y="726" width="1104" height="6"/></clipPath><clipPath id="rw20"><rect x="-12" y="732" width="1104" height="6"/></clipPath><clipPath id="rw21"><rect x="-12" y="738" width="1104" height="6"/></clipPath><clipPath id="rw22"><rect x="-12" y="744" width="1104" height="6"/></clipPath><clipPath id="rw23"><rect x="-12" y="750" width="1104" height="3"/></clipPath><clipPath id="rw24"><rect x="-12" y="756" width="1104" height="6"/></clipPath><clipPath id="rw25"><rect x="-12" y="762" width="1104" height="6"/></clipPath><clipPath id="rw26"><rect x="-12" y="768" width="1104" height="3"/></clipPath><clipPath id="rw27"><rect x="-12" y="774" width="1104" height="6"/></clipPath><clipPath id="rw28"><rect x="-12" y="780" width="1104" height="3"/></clipPath><clipPath id="rw29"><rect x="-12" y="786" width="1104" height="6"/></clipPath><clipPath id="rw30"><rect x="-12" y="792" width="1104" height="6"/></clipPath><clipPath id="rw31"><rect x="-12" y="798" width="1104" height="3"/></clipPath><clipPath id="rw32"><rect x="-12" y="804" width="1104" height="6"/></clipPath><clipPath id="rw33"><rect x="-12" y="810" width="1104" height="3"/></clipPath><clipPath id="rw34"><rect x="-12" y="816" width="1104" height="3"/></clipPath><clipPath id="rw35"><rect x="-12" y="822" width="1104" height="6"/></clipPath><clipPath id="rw36"><rect x="-12" y="828" width="1104" height="3"/></clipPath><clipPath id="rw37"><rect x="-12" y="834" width="1104" height="6"/></clipPath><clipPath id="rw38"><rect x="-12" y="840" width="1104" height="3"/></clipPath><clipPath id="rw39"><rect x="-12" y="846" width="1104" height="3"/></clipPath><clipPath id="rw40"><rect x="-12" y="852" width="1104" height="6"/></clipPath><clipPath id="rw41"><rect x="-12" y="858" width="1104" height="3"/></clipPath><clipPath id="rw42"><rect x="-12" y="864" width="1104" height="6"/></clipPath><clipPath id="rw43"><rect x="-12" y="870" width="1104" height="3"/></clipPath><g id="archr" transform="translate(0 1224) scale(1 -1)"><use href="#arch"/></g><g id="skyb"><rect x="-12" y="-204" width="1104" height="816" fill="#5a0d14"/><rect x="-12" y="-168" width="1104" height="12" fill="url(#d25_600d14)"/><rect x="-12" y="-156" width="1104" height="12" fill="url(#d50_600d14)"/><rect x="-12" y="-144" width="1104" height="12" fill="url(#d75_600d14)"/><rect x="-12" y="-132" width="1104" height="744" fill="#600d14"/><rect x="-12" y="-84" width="1104" height="12" fill="url(#d25_680c13)"/><rect x="-12" y="-72" width="1104" height="12" fill="url(#d50_680c13)"/><rect x="-12" y="-60" width="1104" height="12" fill="url(#d75_680c13)"/><rect x="-12" y="-48" width="1104" height="660" fill="#680c13"/><rect x="-12" y="0" width="1104" height="12" fill="url(#d25_730c13)"/><rect x="-12" y="12" width="1104" height="12" fill="url(#d50_730c13)"/><rect x="-12" y="24" width="1104" height="12" fill="url(#d75_730c13)"/><rect x="-12" y="36" width="1104" height="576" fill="#730c13"/><rect x="-12" y="84" width="1104" height="12" fill="url(#d25_7f0e14)"/><rect x="-12" y="96" width="1104" height="12" fill="url(#d50_7f0e14)"/><rect x="-12" y="108" width="1104" height="12" fill="url(#d75_7f0e14)"/><rect x="-12" y="120" width="1104" height="492" fill="#7f0e14"/><rect x="-12" y="168" width="1104" height="12" fill="url(#d25_8c1015)"/><rect x="-12" y="180" width="1104" height="12" fill="url(#d50_8c1015)"/><rect x="-12" y="192" width="1104" height="12" fill="url(#d75_8c1015)"/><rect x="-12" y="204" width="1104" height="408" fill="#8c1015"/><rect x="-12" y="240" width="1104" height="12" fill="url(#d25_9a1316)"/><rect x="-12" y="252" width="1104" height="12" fill="url(#d50_9a1316)"/><rect x="-12" y="264" width="1104" height="12" fill="url(#d75_9a1316)"/><rect x="-12" y="276" width="1104" height="336" fill="#9a1316"/><rect x="-12" y="312" width="1104" height="12" fill="url(#d25_a8231a)"/><rect x="-12" y="324" width="1104" height="12" fill="url(#d50_a8231a)"/><rect x="-12" y="336" width="1104" height="12" fill="url(#d75_a8231a)"/><rect x="-12" y="348" width="1104" height="264" fill="#a8231a"/><rect x="-12" y="396" width="1104" height="12" fill="url(#d25_b93f1b)"/><rect x="-12" y="408" width="1104" height="12" fill="url(#d50_b93f1b)"/><rect x="-12" y="420" width="1104" height="12" fill="url(#d75_b93f1b)"/><rect x="-12" y="432" width="1104" height="180" fill="#b93f1b"/><rect x="-12" y="468" width="1104" height="12" fill="url(#d25_cc651f)"/><rect x="-12" y="480" width="1104" height="12" fill="url(#d50_cc651f)"/><rect x="-12" y="492" width="1104" height="12" fill="url(#d75_cc651f)"/><rect x="-12" y="504" width="1104" height="108" fill="#cc651f"/><g clip-path="url(#sky)" shape-rendering="crispEdges"><path d="M492 258L492 264L414 264L414 270L372 270L372 276L342 276L342 282L312 282L312 288L288 288L288 294L270 294L270 300L252 300L252 306L234 306L234 312L216 312L216 318L198 318L198 324L186 324L186 330L174 330L174 336L162 336L162 342L144 342L144 348L138 348L138 354L126 354L126 360L114 360L114 366L102 366L102 372L96 372L96 378L84 378L84 384L78 384L78 390L66 390L66 396L60 396L60 402L54 402L54 408L48 408L48 414L42 414L42 420L30 420L30 426L24 426L24 432L18 432L18 438L12 438L12 444L12 444L12 450L6 450L6 456L0 456L0 462L-6 462L-6 468L-12 468L-12 474L-12 474L-12 480L-18 480L-18 486L-24 486L-24 492L-24 492L-24 498L-30 498L-30 504L-30 504L-30 510L-36 510L-36 516L-36 516L-36 522L-42 522L-42 528L-42 528L-42 534L-48 534L-48 540L-48 540L-48 546L-48 546L-48 552L-54 552L-54 558L-54 558L-54 564L-54 564L-54 570L-54 570L-54 576L-60 576L-60 582L-60 582L-60 588L-60 588L-60 594L-60 594L-60 600L-60 600L-60 606L-60 606L-60 612L1128 612L1128 606L1128 606L1128 600L1128 600L1128 594L1128 594L1128 588L1128 588L1128 582L1128 582L1128 576L1122 576L1122 570L1122 570L1122 564L1122 564L1122 558L1122 558L1122 552L1116 552L1116 546L1116 546L1116 540L1116 540L1116 534L1110 534L1110 528L1110 528L1110 522L1104 522L1104 516L1104 516L1104 510L1098 510L1098 504L1098 504L1098 498L1092 498L1092 492L1092 492L1092 486L1086 486L1086 480L1080 480L1080 474L1080 474L1080 468L1074 468L1074 462L1068 462L1068 456L1062 456L1062 450L1056 450L1056 444L1056 444L1056 438L1050 438L1050 432L1044 432L1044 426L1038 426L1038 420L1026 420L1026 414L1020 414L1020 408L1014 408L1014 402L1008 402L1008 396L1002 396L1002 390L990 390L990 384L984 384L984 378L972 378L972 372L966 372L966 366L954 366L954 360L942 360L942 354L930 354L930 348L924 348L924 342L906 342L906 336L894 336L894 330L882 330L882 324L870 324L870 318L852 318L852 312L834 312L834 306L816 306L816 300L798 300L798 294L780 294L780 288L756 288L756 282L726 282L726 276L696 276L696 270L654 270L654 264L576 264L576 258z" fill="url(#d25_a62218)"/><path d="M438 270L438 276L390 276L390 282L354 282L354 288L324 288L324 294L300 294L300 300L276 300L276 306L258 306L258 312L240 312L240 318L222 318L222 324L210 324L210 330L192 330L192 336L180 336L180 342L168 342L168 348L156 348L156 354L144 354L144 360L132 360L132 366L120 366L120 372L114 372L114 378L102 378L102 384L96 384L96 390L84 390L84 396L78 396L78 402L72 402L72 408L60 408L60 414L54 414L54 420L48 420L48 426L42 426L42 432L36 432L36 438L30 438L30 444L24 444L24 450L18 450L18 456L12 456L12 462L6 462L6 468L6 468L6 474L0 474L0 480L-6 480L-6 486L-12 486L-12 492L-12 492L-12 498L-18 498L-18 504L-18 504L-18 510L-24 510L-24 516L-24 516L-24 522L-30 522L-30 528L-30 528L-30 534L-36 534L-36 540L-36 540L-36 546L-36 546L-36 552L-42 552L-42 558L-42 558L-42 564L-42 564L-42 570L-42 570L-42 576L-48 576L-48 582L-48 582L-48 588L-48 588L-48 594L-48 594L-48 600L-48 600L-48 606L-48 606L-48 612L1116 612L1116 606L1116 606L1116 600L1116 600L1116 594L1116 594L1116 588L1116 588L1116 582L1116 582L1116 576L1110 576L1110 570L1110 570L1110 564L1110 564L1110 558L1110 558L1110 552L1104 552L1104 546L1104 546L1104 540L1104 540L1104 534L1098 534L1098 528L1098 528L1098 522L1092 522L1092 516L1092 516L1092 510L1086 510L1086 504L1086 504L1086 498L1080 498L1080 492L1080 492L1080 486L1074 486L1074 480L1068 480L1068 474L1062 474L1062 468L1062 468L1062 462L1056 462L1056 456L1050 456L1050 450L1044 450L1044 444L1038 444L1038 438L1032 438L1032 432L1026 432L1026 426L1020 426L1020 420L1014 420L1014 414L1008 414L1008 408L996 408L996 402L990 402L990 396L984 396L984 390L972 390L972 384L966 384L966 378L954 378L954 372L948 372L948 366L936 366L936 360L924 360L924 354L912 354L912 348L900 348L900 342L888 342L888 336L876 336L876 330L858 330L858 324L846 324L846 318L828 318L828 312L810 312L810 306L792 306L792 300L768 300L768 294L744 294L744 288L714 288L714 282L678 282L678 276L630 276L630 270z" fill="url(#d50_a62218)"/><path d="M456 276L456 282L402 282L402 288L366 288L366 294L336 294L336 300L312 300L312 306L288 306L288 312L270 312L270 318L252 318L252 324L234 324L234 330L216 330L216 336L204 336L204 342L186 342L186 348L174 348L174 354L162 354L162 360L150 360L150 366L138 366L138 372L132 372L132 378L120 378L120 384L108 384L108 390L102 390L102 396L96 396L96 402L84 402L84 408L78 408L78 414L72 414L72 420L60 420L60 426L54 426L54 432L48 432L48 438L42 438L42 444L36 444L36 450L30 450L30 456L24 456L24 462L24 462L24 468L18 468L18 474L12 474L12 480L6 480L6 486L6 486L6 492L0 492L0 498L-6 498L-6 504L-6 504L-6 510L-12 510L-12 516L-12 516L-12 522L-18 522L-18 528L-18 528L-18 534L-24 534L-24 540L-24 540L-24 546L-24 546L-24 552L-30 552L-30 558L-30 558L-30 564L-30 564L-30 570L-30 570L-30 576L-36 576L-36 582L-36 582L-36 588L-36 588L-36 594L-36 594L-36 600L-36 600L-36 606L-36 606L-36 612L1104 612L1104 606L1104 606L1104 600L1104 600L1104 594L1104 594L1104 588L1104 588L1104 582L1104 582L1104 576L1098 576L1098 570L1098 570L1098 564L1098 564L1098 558L1098 558L1098 552L1092 552L1092 546L1092 546L1092 540L1092 540L1092 534L1086 534L1086 528L1086 528L1086 522L1080 522L1080 516L1080 516L1080 510L1074 510L1074 504L1074 504L1074 498L1068 498L1068 492L1062 492L1062 486L1062 486L1062 480L1056 480L1056 474L1050 474L1050 468L1044 468L1044 462L1044 462L1044 456L1038 456L1038 450L1032 450L1032 444L1026 444L1026 438L1020 438L1020 432L1014 432L1014 426L1008 426L1008 420L996 420L996 414L990 414L990 408L984 408L984 402L972 402L972 396L966 396L966 390L960 390L960 384L948 384L948 378L936 378L936 372L930 372L930 366L918 366L918 360L906 360L906 354L894 354L894 348L882 348L882 342L864 342L864 336L852 336L852 330L834 330L834 324L816 324L816 318L798 318L798 312L780 312L780 306L756 306L756 300L732 300L732 294L702 294L702 288L666 288L666 282L612 282L612 276z" fill="#a62218"/><path d="M492 306L492 312L426 312L426 318L384 318L384 324L354 324L354 330L330 330L330 336L312 336L312 342L288 342L288 348L270 348L270 354L258 354L258 360L240 360L240 366L228 366L228 372L216 372L216 378L204 378L204 384L192 384L192 390L180 390L180 396L168 396L168 402L162 402L162 408L150 408L150 414L144 414L144 420L132 420L132 426L126 426L126 432L120 432L120 438L114 438L114 444L108 444L108 450L102 450L102 456L96 456L96 462L90 462L90 468L84 468L84 474L78 474L78 480L72 480L72 486L66 486L66 492L66 492L66 498L60 498L60 504L54 504L54 510L54 510L54 516L48 516L48 522L48 522L48 528L42 528L42 534L42 534L42 540L36 540L36 546L36 546L36 552L36 552L36 558L30 558L30 564L30 564L30 570L30 570L30 576L30 576L30 582L24 582L24 588L24 588L24 594L24 594L24 600L24 600L24 606L24 606L24 612L1044 612L1044 606L1044 606L1044 600L1044 600L1044 594L1044 594L1044 588L1044 588L1044 582L1038 582L1038 576L1038 576L1038 570L1038 570L1038 564L1038 564L1038 558L1032 558L1032 552L1032 552L1032 546L1032 546L1032 540L1026 540L1026 534L1026 534L1026 528L1020 528L1020 522L1020 522L1020 516L1014 516L1014 510L1014 510L1014 504L1008 504L1008 498L1002 498L1002 492L1002 492L1002 486L996 486L996 480L990 480L990 474L984 474L984 468L978 468L978 462L972 462L972 456L966 456L966 450L960 450L960 444L954 444L954 438L948 438L948 432L942 432L942 426L936 426L936 420L924 420L924 414L918 414L918 408L906 408L906 402L900 402L900 396L888 396L888 390L876 390L876 384L864 384L864 378L852 378L852 372L840 372L840 366L828 366L828 360L810 360L810 354L798 354L798 348L780 348L780 342L756 342L756 336L738 336L738 330L714 330L714 324L684 324L684 318L642 318L642 312L576 312L576 306z" fill="url(#d25_b9391b)"/><path d="M444 318L444 324L402 324L402 330L366 330L366 336L342 336L342 342L318 342L318 348L300 348L300 354L282 354L282 360L264 360L264 366L252 366L252 372L234 372L234 378L222 378L222 384L210 384L210 390L198 390L198 396L186 396L186 402L180 402L180 408L168 408L168 414L162 414L162 420L150 420L150 426L144 426L144 432L132 432L132 438L126 438L126 444L120 444L120 450L114 450L114 456L108 456L108 462L102 462L102 468L96 468L96 474L90 474L90 480L84 480L84 486L84 486L84 492L78 492L78 498L72 498L72 504L66 504L66 510L66 510L66 516L60 516L60 522L60 522L60 528L54 528L54 534L54 534L54 540L48 540L48 546L48 546L48 552L48 552L48 558L42 558L42 564L42 564L42 570L42 570L42 576L42 576L42 582L36 582L36 588L36 588L36 594L36 594L36 600L36 600L36 606L36 606L36 612L1032 612L1032 606L1032 606L1032 600L1032 600L1032 594L1032 594L1032 588L1032 588L1032 582L1026 582L1026 576L1026 576L1026 570L1026 570L1026 564L1026 564L1026 558L1020 558L1020 552L1020 552L1020 546L1020 546L1020 540L1014 540L1014 534L1014 534L1014 528L1008 528L1008 522L1008 522L1008 516L1002 516L1002 510L1002 510L1002 504L996 504L996 498L990 498L990 492L984 492L984 486L984 486L984 480L978 480L978 474L972 474L972 468L966 468L966 462L960 462L960 456L954 456L954 450L948 450L948 444L942 444L942 438L936 438L936 432L924 432L924 426L918 426L918 420L906 420L906 414L900 414L900 408L888 408L888 402L882 402L882 396L870 396L870 390L858 390L858 384L846 384L846 378L834 378L834 372L816 372L816 366L804 366L804 360L786 360L786 354L768 354L768 348L750 348L750 342L726 342L726 336L702 336L702 330L666 330L666 324L624 324L624 318z" fill="url(#d50_b9391b)"/><path d="M462 324L462 330L414 330L414 336L378 336L378 342L354 342L354 348L330 348L330 354L306 354L306 360L288 360L288 366L276 366L276 372L258 372L258 378L246 378L246 384L228 384L228 390L216 390L216 396L204 396L204 402L198 402L198 408L186 408L186 414L174 414L174 420L168 420L168 426L156 426L156 432L150 432L150 438L144 438L144 444L138 444L138 450L126 450L126 456L120 456L120 462L114 462L114 468L108 468L108 474L102 474L102 480L102 480L102 486L96 486L96 492L90 492L90 498L84 498L84 504L84 504L84 510L78 510L78 516L72 516L72 522L72 522L72 528L66 528L66 534L66 534L66 540L60 540L60 546L60 546L60 552L60 552L60 558L54 558L54 564L54 564L54 570L54 570L54 576L54 576L54 582L48 582L48 588L48 588L48 594L48 594L48 600L48 600L48 606L48 606L48 612L1020 612L1020 606L1020 606L1020 600L1020 600L1020 594L1020 594L1020 588L1020 588L1020 582L1014 582L1014 576L1014 576L1014 570L1014 570L1014 564L1014 564L1014 558L1008 558L1008 552L1008 552L1008 546L1008 546L1008 540L1002 540L1002 534L1002 534L1002 528L996 528L996 522L996 522L996 516L990 516L990 510L984 510L984 504L984 504L984 498L978 498L978 492L972 492L972 486L966 486L966 480L966 480L966 474L960 474L960 468L954 468L954 462L948 462L948 456L942 456L942 450L930 450L930 444L924 444L924 438L918 438L918 432L912 432L912 426L900 426L900 420L894 420L894 414L882 414L882 408L870 408L870 402L864 402L864 396L852 396L852 390L840 390L840 384L822 384L822 378L810 378L810 372L792 372L792 366L780 366L780 360L762 360L762 354L738 354L738 348L714 348L714 342L690 342L690 336L654 336L654 330L606 330L606 324z" fill="#b9391b"/><path d="M498 354L498 360L432 360L432 366L396 366L396 372L372 372L372 378L348 378L348 384L330 384L330 390L312 390L312 396L294 396L294 402L282 402L282 408L264 408L264 414L252 414L252 420L240 420L240 426L234 426L234 432L222 432L222 438L210 438L210 444L204 444L204 450L198 450L198 456L186 456L186 462L180 462L180 468L174 468L174 474L168 474L168 480L162 480L162 486L156 486L156 492L150 492L150 498L144 498L144 504L138 504L138 510L138 510L138 516L132 516L132 522L126 522L126 528L126 528L126 534L120 534L120 540L120 540L120 546L114 546L114 552L114 552L114 558L108 558L108 564L108 564L108 570L108 570L108 576L108 576L108 582L102 582L102 588L102 588L102 594L102 594L102 600L102 600L102 606L102 606L102 612L966 612L966 606L966 606L966 600L966 600L966 594L966 594L966 588L966 588L966 582L960 582L960 576L960 576L960 570L960 570L960 564L960 564L960 558L954 558L954 552L954 552L954 546L948 546L948 540L948 540L948 534L942 534L942 528L942 528L942 522L936 522L936 516L930 516L930 510L930 510L930 504L924 504L924 498L918 498L918 492L912 492L912 486L906 486L906 480L900 480L900 474L894 474L894 468L888 468L888 462L882 462L882 456L870 456L870 450L864 450L864 444L858 444L858 438L846 438L846 432L834 432L834 426L828 426L828 420L816 420L816 414L804 414L804 408L786 408L786 402L774 402L774 396L756 396L756 390L738 390L738 384L720 384L720 378L696 378L696 372L672 372L672 366L636 366L636 360L570 360L570 354z" fill="url(#d25_cd5f1f)"/><path d="M450 366L450 372L408 372L408 378L384 378L384 384L360 384L360 390L336 390L336 396L318 396L318 402L300 402L300 408L288 408L288 414L276 414L276 420L264 420L264 426L252 426L252 432L240 432L240 438L228 438L228 444L222 444L222 450L210 450L210 456L204 456L204 462L198 462L198 468L186 468L186 474L180 474L180 480L174 480L174 486L168 486L168 492L162 492L162 498L156 498L156 504L156 504L156 510L150 510L150 516L144 516L144 522L138 522L138 528L138 528L138 534L132 534L132 540L132 540L132 546L126 546L126 552L126 552L126 558L120 558L120 564L120 564L120 570L120 570L120 576L120 576L120 582L114 582L114 588L114 588L114 594L114 594L114 600L114 600L114 606L114 606L114 612L954 612L954 606L954 606L954 600L954 600L954 594L954 594L954 588L954 588L954 582L948 582L948 576L948 576L948 570L948 570L948 564L948 564L948 558L942 558L942 552L942 552L942 546L936 546L936 540L936 540L936 534L930 534L930 528L930 528L930 522L924 522L924 516L918 516L918 510L912 510L912 504L912 504L912 498L906 498L906 492L900 492L900 486L894 486L894 480L888 480L888 474L882 474L882 468L870 468L870 462L864 462L864 456L858 456L858 450L846 450L846 444L840 444L840 438L828 438L828 432L816 432L816 426L804 426L804 420L792 420L792 414L780 414L780 408L768 408L768 402L750 402L750 396L732 396L732 390L708 390L708 384L684 384L684 378L660 378L660 372L618 372L618 366z" fill="url(#d50_cd5f1f)"/><path d="M468 372L468 378L426 378L426 384L390 384L390 390L366 390L366 396L348 396L348 402L330 402L330 408L312 408L312 414L294 414L294 420L282 420L282 426L270 426L270 432L258 432L258 438L246 438L246 444L240 444L240 450L228 450L228 456L222 456L222 462L210 462L210 468L204 468L204 474L198 474L198 480L192 480L192 486L186 486L186 492L180 492L180 498L174 498L174 504L168 504L168 510L162 510L162 516L156 516L156 522L156 522L156 528L150 528L150 534L144 534L144 540L144 540L144 546L138 546L138 552L138 552L138 558L138 558L138 564L132 564L132 570L132 570L132 576L132 576L132 582L126 582L126 588L126 588L126 594L126 594L126 600L126 600L126 606L126 606L126 612L942 612L942 606L942 606L942 600L942 600L942 594L942 594L942 588L942 588L942 582L936 582L936 576L936 576L936 570L936 570L936 564L930 564L930 558L930 558L930 552L930 552L930 546L924 546L924 540L924 540L924 534L918 534L918 528L912 528L912 522L912 522L912 516L906 516L906 510L900 510L900 504L894 504L894 498L888 498L888 492L882 492L882 486L876 486L876 480L870 480L870 474L864 474L864 468L858 468L858 462L846 462L846 456L840 456L840 450L828 450L828 444L822 444L822 438L810 438L810 432L798 432L798 426L786 426L786 420L774 420L774 414L756 414L756 408L738 408L738 402L720 402L720 396L702 396L702 390L678 390L678 384L642 384L642 378L600 378L600 372z" fill="#cd5f1f"/><path d="M456 402L456 408L420 408L420 414L390 414L390 420L372 420L372 426L354 426L354 432L336 432L336 438L318 438L318 444L306 444L306 450L294 450L294 456L282 456L282 462L276 462L276 468L264 468L264 474L252 474L252 480L246 480L246 486L240 486L240 492L234 492L234 498L228 498L228 504L222 504L222 510L216 510L216 516L210 516L210 522L204 522L204 528L198 528L198 534L198 534L198 540L192 540L192 546L186 546L186 552L186 552L186 558L180 558L180 564L180 564L180 570L180 570L180 576L174 576L174 582L174 582L174 588L174 588L174 594L174 594L174 600L174 600L174 606L174 606L174 612L894 612L894 606L894 606L894 600L894 600L894 594L894 594L894 588L894 588L894 582L894 582L894 576L888 576L888 570L888 570L888 564L888 564L888 558L882 558L882 552L882 552L882 546L876 546L876 540L870 540L870 534L870 534L870 528L864 528L864 522L858 522L858 516L852 516L852 510L846 510L846 504L840 504L840 498L834 498L834 492L828 492L828 486L822 486L822 480L816 480L816 474L804 474L804 468L792 468L792 462L786 462L786 456L774 456L774 450L762 450L762 444L750 444L750 438L732 438L732 432L714 432L714 426L696 426L696 420L678 420L678 414L648 414L648 408L612 408L612 402z" fill="url(#d25_de8a27)"/><path d="M474 408L474 414L432 414L432 420L402 420L402 426L378 426L378 432L360 432L360 438L342 438L342 444L330 444L330 450L312 450L312 456L300 456L300 462L294 462L294 468L282 468L282 474L270 474L270 480L264 480L264 486L252 486L252 492L246 492L246 498L240 498L240 504L234 504L234 510L228 510L228 516L222 516L222 522L216 522L216 528L210 528L210 534L210 534L210 540L204 540L204 546L204 546L204 552L198 552L198 558L198 558L198 564L192 564L192 570L192 570L192 576L186 576L186 582L186 582L186 588L186 588L186 594L186 594L186 600L186 600L186 606L186 606L186 612L882 612L882 606L882 606L882 600L882 600L882 594L882 594L882 588L882 588L882 582L882 582L882 576L876 576L876 570L876 570L876 564L870 564L870 558L870 558L870 552L864 552L864 546L864 546L864 540L858 540L858 534L858 534L858 528L852 528L852 522L846 522L846 516L840 516L840 510L834 510L834 504L828 504L828 498L822 498L822 492L816 492L816 486L804 486L804 480L798 480L798 474L786 474L786 468L774 468L774 462L768 462L768 456L756 456L756 450L738 450L738 444L726 444L726 438L708 438L708 432L690 432L690 426L666 426L666 420L636 420L636 414L594 414L594 408z" fill="url(#d50_de8a27)"/><path d="M498 414L498 420L444 420L444 426L414 426L414 432L390 432L390 438L366 438L366 444L354 444L354 450L336 450L336 456L324 456L324 462L312 462L312 468L300 468L300 474L288 474L288 480L282 480L282 486L270 486L270 492L264 492L264 498L258 498L258 504L246 504L246 510L240 510L240 516L234 516L234 522L234 522L234 528L228 528L228 534L222 534L222 540L216 540L216 546L216 546L216 552L210 552L210 558L210 558L210 564L204 564L204 570L204 570L204 576L198 576L198 582L198 582L198 588L198 588L198 594L198 594L198 600L198 600L198 606L198 606L198 612L870 612L870 606L870 606L870 600L870 600L870 594L870 594L870 588L870 588L870 582L870 582L870 576L864 576L864 570L864 570L864 564L858 564L858 558L858 558L858 552L852 552L852 546L852 546L852 540L846 540L846 534L840 534L840 528L834 528L834 522L834 522L834 516L828 516L828 510L822 510L822 504L810 504L810 498L804 498L804 492L798 492L798 486L786 486L786 480L780 480L780 474L768 474L768 468L756 468L756 462L744 462L744 456L732 456L732 450L714 450L714 444L702 444L702 438L678 438L678 432L654 432L654 426L624 426L624 420L570 420L570 414z" fill="#de8a27"/><path d="M504 438L504 444L450 444L450 450L420 450L420 456L396 456L396 462L378 462L378 468L366 468L366 474L348 474L348 480L336 480L336 486L330 486L330 492L318 492L318 498L306 498L306 504L300 504L300 510L294 510L294 516L282 516L282 522L276 522L276 528L270 528L270 534L270 534L270 540L264 540L264 546L258 546L258 552L252 552L252 558L252 558L252 564L246 564L246 570L246 570L246 576L246 576L246 582L240 582L240 588L240 588L240 594L240 594L240 600L240 600L240 606L240 606L240 612L828 612L828 606L828 606L828 600L828 600L828 594L828 594L828 588L828 588L828 582L822 582L822 576L822 576L822 570L822 570L822 564L816 564L816 558L816 558L816 552L810 552L810 546L804 546L804 540L798 540L798 534L798 534L798 528L792 528L792 522L786 522L786 516L774 516L774 510L768 510L768 504L762 504L762 498L750 498L750 492L738 492L738 486L732 486L732 480L720 480L720 474L702 474L702 468L690 468L690 462L672 462L672 456L648 456L648 450L618 450L618 444L564 444L564 438z" fill="url(#d25_ebb23f)"/><path d="M462 450L462 456L432 456L432 462L408 462L408 468L390 468L390 474L372 474L372 480L360 480L360 486L348 486L348 492L336 492L336 498L324 498L324 504L318 504L318 510L306 510L306 516L300 516L300 522L294 522L294 528L288 528L288 534L282 534L282 540L276 540L276 546L270 546L270 552L270 552L270 558L264 558L264 564L258 564L258 570L258 570L258 576L258 576L258 582L252 582L252 588L252 588L252 594L252 594L252 600L252 600L252 606L252 606L252 612L816 612L816 606L816 606L816 600L816 600L816 594L816 594L816 588L816 588L816 582L810 582L810 576L810 576L810 570L810 570L810 564L804 564L804 558L798 558L798 552L798 552L798 546L792 546L792 540L786 540L786 534L780 534L780 528L774 528L774 522L768 522L768 516L762 516L762 510L750 510L750 504L744 504L744 498L732 498L732 492L720 492L720 486L708 486L708 480L696 480L696 474L678 474L678 468L660 468L660 462L636 462L636 456L606 456L606 450z" fill="url(#d50_ebb23f)"/><path d="M480 456L480 462L444 462L444 468L420 468L420 474L396 474L396 480L384 480L384 486L366 486L366 492L354 492L354 498L342 498L342 504L330 504L330 510L324 510L324 516L318 516L318 522L306 522L306 528L300 528L300 534L294 534L294 540L288 540L288 546L288 546L288 552L282 552L282 558L276 558L276 564L276 564L276 570L270 570L270 576L270 576L270 582L264 582L264 588L264 588L264 594L264 594L264 600L264 600L264 606L264 606L264 612L804 612L804 606L804 606L804 600L804 600L804 594L804 594L804 588L804 588L804 582L798 582L798 576L798 576L798 570L792 570L792 564L792 564L792 558L786 558L786 552L780 552L780 546L780 546L780 540L774 540L774 534L768 534L768 528L762 528L762 522L750 522L750 516L744 516L744 510L738 510L738 504L726 504L726 498L714 498L714 492L702 492L702 486L684 486L684 480L672 480L672 474L648 474L648 468L624 468L624 462L588 462L588 456z" fill="#ebb23f"/><path d="M504 474L504 480L462 480L462 486L432 486L432 492L414 492L414 498L396 498L396 504L384 504L384 510L372 510L372 516L360 516L360 522L354 522L354 528L342 528L342 534L336 534L336 540L330 540L330 546L324 546L324 552L318 552L318 558L318 558L318 564L312 564L312 570L306 570L306 576L306 576L306 582L300 582L300 588L300 588L300 594L300 594L300 600L300 600L300 606L300 606L300 612L768 612L768 606L768 606L768 600L768 600L768 594L768 594L768 588L768 588L768 582L762 582L762 576L762 576L762 570L756 570L756 564L750 564L750 558L750 558L750 552L744 552L744 546L738 546L738 540L732 540L732 534L726 534L726 528L714 528L714 522L708 522L708 516L696 516L696 510L684 510L684 504L672 504L672 498L654 498L654 492L636 492L636 486L606 486L606 480L564 480L564 474z" fill="url(#d25_f3d27a)"/><path d="M474 486L474 492L444 492L444 498L420 498L420 504L408 504L408 510L390 510L390 516L378 516L378 522L372 522L372 528L360 528L360 534L354 534L354 540L348 540L348 546L342 546L342 552L336 552L336 558L330 558L330 564L324 564L324 570L318 570L318 576L318 576L318 582L318 582L318 588L312 588L312 594L312 594L312 600L312 600L312 606L312 606L312 612L756 612L756 606L756 606L756 600L756 600L756 594L756 594L756 588L750 588L750 582L750 582L750 576L750 576L750 570L744 570L744 564L738 564L738 558L732 558L732 552L726 552L726 546L720 546L720 540L714 540L714 534L708 534L708 528L696 528L696 522L690 522L690 516L678 516L678 510L660 510L660 504L648 504L648 498L624 498L624 492L594 492L594 486z" fill="url(#d50_f3d27a)"/><path d="M486 492L486 498L456 498L456 504L432 504L432 510L414 510L414 516L402 516L402 522L390 522L390 528L378 528L378 534L366 534L366 540L360 540L360 546L354 546L354 552L348 552L348 558L342 558L342 564L336 564L336 570L336 570L336 576L330 576L330 582L330 582L330 588L324 588L324 594L324 594L324 600L324 600L324 606L324 606L324 612L744 612L744 606L744 606L744 600L744 600L744 594L744 594L744 588L738 588L738 582L738 582L738 576L732 576L732 570L732 570L732 564L726 564L726 558L720 558L720 552L714 552L714 546L708 546L708 540L702 540L702 534L690 534L690 528L678 528L678 522L666 522L666 516L654 516L654 510L636 510L636 504L612 504L612 498L582 498L582 492z" fill="#f3d27a"/></g><clipPath id="sunclip"><path d="M504 462L504 468L480 468L480 474L468 474L468 480L456 480L456 486L450 486L450 492L438 492L438 498L432 498L432 504L426 504L426 510L420 510L420 516L414 516L414 522L414 522L414 528L408 528L408 534L402 534L402 540L402 540L402 546L396 546L396 552L396 552L396 558L390 558L390 564L390 564L390 570L390 570L390 576L390 576L390 582L384 582L384 588L384 588L384 594L384 594L384 600L384 600L384 606L384 606L384 612L684 612L684 606L684 606L684 600L684 600L684 594L684 594L684 588L684 588L684 582L678 582L678 576L678 576L678 570L678 570L678 564L678 564L678 558L672 558L672 552L672 552L672 546L666 546L666 540L666 540L666 534L660 534L660 528L654 528L654 522L654 522L654 516L648 516L648 510L642 510L642 504L636 504L636 498L630 498L630 492L618 492L618 486L612 486L612 480L600 480L600 474L588 474L588 468L564 468L564 462z"/></clipPath><rect x="-12" y="564" width="1104" height="12" fill="url(#d25_f3d27a)" opacity=".42" shape-rendering="crispEdges"/><rect x="-12" y="576" width="1104" height="12" fill="url(#d50_f3d27a)" opacity=".42" shape-rendering="crispEdges"/><rect x="-12" y="588" width="1104" height="12" fill="url(#d75_f3d27a)" opacity=".42" shape-rendering="crispEdges"/><rect x="-12" y="600" width="1104" height="12" fill="#f3d27a" opacity=".42"/></g><g id="sunb"><g shape-rendering="crispEdges"><path d="M504 462L504 468L480 468L480 474L468 474L468 480L456 480L456 486L450 486L450 492L438 492L438 498L432 498L432 504L426 504L426 510L420 510L420 516L414 516L414 522L414 522L414 528L408 528L408 534L402 534L402 540L402 540L402 546L396 546L396 552L396 552L396 558L390 558L390 564L390 564L390 570L390 570L390 576L390 576L390 582L384 582L384 588L384 588L384 594L384 594L384 600L384 600L384 606L384 606L384 612L684 612L684 606L684 606L684 600L684 600L684 594L684 594L684 588L684 588L684 582L678 582L678 576L678 576L678 570L678 570L678 564L678 564L678 558L672 558L672 552L672 552L672 546L666 546L666 540L666 540L666 534L660 534L660 528L654 528L654 522L654 522L654 516L648 516L648 510L642 510L642 504L636 504L636 498L630 498L630 492L618 492L618 486L612 486L612 480L600 480L600 474L588 474L588 468L564 468L564 462z" fill="#f9efd2"/><g clip-path="url(#sunclip)"><rect x="374" y="516" width="320" height="12" fill="url(#d25_f1dca4)"/><rect x="374" y="528" width="320" height="12" fill="url(#d50_f1dca4)"/><rect x="374" y="540" width="320" height="12" fill="url(#d75_f1dca4)"/><rect x="374" y="552" width="320" height="60" fill="#f1dca4"/><rect x="374" y="552" width="320" height="12" fill="url(#d25_eec878)"/><rect x="374" y="564" width="320" height="12" fill="url(#d50_eec878)"/><rect x="374" y="576" width="320" height="12" fill="url(#d75_eec878)"/><rect x="374" y="588" width="320" height="24" fill="#eec878"/></g></g></g><g id="world"><use href="#skyb"/><use href="#sunb"/><rect x="-12" y="564" width="1104" height="12" fill="url(#d25_f3d27a)" opacity=".42" shape-rendering="crispEdges"/><rect x="-12" y="576" width="1104" height="12" fill="url(#d50_f3d27a)" opacity=".42" shape-rendering="crispEdges"/><rect x="-12" y="588" width="1104" height="12" fill="url(#d75_f3d27a)" opacity=".42" shape-rendering="crispEdges"/><rect x="-12" y="600" width="1104" height="12" fill="#f3d27a" opacity=".42"/><use href="#arch"/></g><pattern id="d25_ecd08c" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#ecd08c"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_ecd08c" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#ecd08c"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_ecd08c" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#ecd08c"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d50_dcc48f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#dcc48f"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_5e0b12" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#5e0b12"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_c9a965" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#c9a965"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_600d14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#600d14"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_600d14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#600d14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_600d14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#600d14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_680c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#680c13"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_680c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#680c13"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_680c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#680c13"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_730c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#730c13"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_730c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#730c13"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_730c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#730c13"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_7f0e14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#7f0e14"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_7f0e14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#7f0e14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_7f0e14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#7f0e14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_8c1015" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#8c1015"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_8c1015" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#8c1015"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_8c1015" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#8c1015"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_9a1316" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#9a1316"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_9a1316" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#9a1316"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_9a1316" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#9a1316"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_a8231a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#a8231a"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_a8231a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#a8231a"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_a8231a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#a8231a"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_b93f1b" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#b93f1b"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_b93f1b" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#b93f1b"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_b93f1b" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#b93f1b"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_cc651f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#cc651f"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_cc651f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#cc651f"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_cc651f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#cc651f"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d50_e8b53e" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#e8b53e"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d50_f0c75a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f0c75a"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d50_f6d98a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f6d98a"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_a62218" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#a62218"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_a62218" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#a62218"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_b9391b" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#b9391b"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_b9391b" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#b9391b"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_cd5f1f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#cd5f1f"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_cd5f1f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#cd5f1f"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_de8a27" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#de8a27"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_de8a27" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#de8a27"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_ebb23f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#ebb23f"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_ebb23f" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#ebb23f"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_f3d27a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f3d27a"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_f3d27a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f3d27a"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d25_f1dca4" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f1dca4"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_f1dca4" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f1dca4"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_f1dca4" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f1dca4"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_eec878" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#eec878"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_eec878" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#eec878"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_eec878" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#eec878"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d75_f3d27a" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#f3d27a"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_7d0e14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#7d0e14"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_7d0e14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#7d0e14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_7d0e14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#7d0e14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_6a0c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#6a0c13"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_6a0c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#6a0c13"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_6a0c13" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#6a0c13"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern><pattern id="d25_5a0d14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#5a0d14"><rect x="0" y="0" width="6" height="6"/></g></pattern><pattern id="d50_5a0d14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#5a0d14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/></g></pattern><pattern id="d75_5a0d14" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="#5a0d14"><rect x="0" y="0" width="6" height="6"/><rect x="6" y="6" width="6" height="6"/><rect x="6" y="0" width="6" height="6"/></g></pattern></defs><g transform="translate(0 204)"><use href="#world"/><g fill="#4a0b12" opacity=".9"><g class="fl" style="--x0:-420px;--x1:692px;--y0:0px;--y1:-14px;--dur:88s;--dl:-33.2s"><g class="f0" style="--fd:9.6s;--fo:-2.1s"><rect x="396" y="441" width="4" height="3"/><rect x="400" y="441" width="4" height="3"/><rect x="404" y="441" width="4" height="3"/><rect x="408" y="441" width="4" height="3"/><rect x="412" y="441" width="4" height="3"/><rect x="404" y="444" width="4" height="3"/></g><g class="f1" style="--fd:9.6s;--fo:-2.1s"><rect x="396" y="438" width="4" height="3"/><rect x="400" y="438" width="4" height="3"/><rect x="408" y="438" width="4" height="3"/><rect x="412" y="438" width="4" height="3"/><rect x="404" y="441" width="4" height="3"/></g><g class="f2" style="--fd:9.6s;--fo:-2.1s"><rect x="396" y="444" width="4" height="3"/><rect x="400" y="444" width="4" height="3"/><rect x="408" y="444" width="4" height="3"/><rect x="412" y="444" width="4" height="3"/><rect x="404" y="441" width="4" height="3"/></g></g><g class="fl" style="--x0:-448px;--x1:664px;--y0:0px;--y1:12px;--dur:74s;--dl:-29.8s"><g class="f0" style="--fd:11.4s;--fo:-6.3s"><rect x="424" y="455" width="4" height="3"/><rect x="428" y="455" width="4" height="3"/><rect x="432" y="455" width="4" height="3"/><rect x="436" y="455" width="4" height="3"/><rect x="440" y="455" width="4" height="3"/><rect x="432" y="458" width="4" height="3"/></g><g class="f1" style="--fd:11.4s;--fo:-6.3s"><rect x="424" y="452" width="4" height="3"/><rect x="428" y="452" width="4" height="3"/><rect x="436" y="452" width="4" height="3"/><rect x="440" y="452" width="4" height="3"/><rect x="432" y="455" width="4" height="3"/></g><g class="f2" style="--fd:11.4s;--fo:-6.3s"><rect x="424" y="458" width="4" height="3"/><rect x="428" y="458" width="4" height="3"/><rect x="436" y="458" width="4" height="3"/><rect x="440" y="458" width="4" height="3"/><rect x="432" y="455" width="4" height="3"/></g></g><g class="fl" style="--x0:-396px;--x1:716px;--y0:0px;--y1:-10px;--dur:96s;--dl:-34.2s"><g class="f0" style="--fd:10.4s;--fo:-4.4s"><rect x="372" y="465" width="4" height="3"/><rect x="376" y="465" width="4" height="3"/><rect x="380" y="465" width="4" height="3"/><rect x="384" y="465" width="4" height="3"/><rect x="388" y="465" width="4" height="3"/><rect x="380" y="468" width="4" height="3"/></g><g class="f1" style="--fd:10.4s;--fo:-4.4s"><rect x="372" y="462" width="4" height="3"/><rect x="376" y="462" width="4" height="3"/><rect x="384" y="462" width="4" height="3"/><rect x="388" y="462" width="4" height="3"/><rect x="380" y="465" width="4" height="3"/></g><g class="f2" style="--fd:10.4s;--fo:-4.4s"><rect x="372" y="468" width="4" height="3"/><rect x="376" y="468" width="4" height="3"/><rect x="384" y="468" width="4" height="3"/><rect x="388" y="468" width="4" height="3"/><rect x="380" y="465" width="4" height="3"/></g></g><g class="fl" style="--x0:-606px;--x1:506px;--y0:0px;--y1:16px;--dur:80s;--dl:-43.6s"><g class="f0" style="--fd:12.2s;--fo:-8.1s"><rect x="582" y="405" width="4" height="3"/><rect x="586" y="405" width="4" height="3"/><rect x="590" y="405" width="4" height="3"/><rect x="594" y="405" width="4" height="3"/><rect x="598" y="405" width="4" height="3"/><rect x="590" y="408" width="4" height="3"/></g><g class="f1" style="--fd:12.2s;--fo:-8.1s"><rect x="582" y="402" width="4" height="3"/><rect x="586" y="402" width="4" height="3"/><rect x="594" y="402" width="4" height="3"/><rect x="598" y="402" width="4" height="3"/><rect x="590" y="405" width="4" height="3"/></g><g class="f2" style="--fd:12.2s;--fo:-8.1s"><rect x="582" y="408" width="4" height="3"/><rect x="586" y="408" width="4" height="3"/><rect x="594" y="408" width="4" height="3"/><rect x="598" y="408" width="4" height="3"/><rect x="590" y="405" width="4" height="3"/></g></g><g class="fl" style="--x0:-630px;--x1:482px;--y0:0px;--y1:-12px;--dur:68s;--dl:-38.5s"><g class="f0" style="--fd:10.9s;--fo:-0.9s"><rect x="606" y="417" width="4" height="3"/><rect x="610" y="417" width="4" height="3"/><rect x="614" y="417" width="4" height="3"/><rect x="618" y="417" width="4" height="3"/><rect x="622" y="417" width="4" height="3"/><rect x="614" y="420" width="4" height="3"/></g><g class="f1" style="--fd:10.9s;--fo:-0.9s"><rect x="606" y="414" width="4" height="3"/><rect x="610" y="414" width="4" height="3"/><rect x="618" y="414" width="4" height="3"/><rect x="622" y="414" width="4" height="3"/><rect x="614" y="417" width="4" height="3"/></g><g class="f2" style="--fd:10.9s;--fo:-0.9s"><rect x="606" y="420" width="4" height="3"/><rect x="610" y="420" width="4" height="3"/><rect x="618" y="420" width="4" height="3"/><rect x="622" y="420" width="4" height="3"/><rect x="614" y="417" width="4" height="3"/></g></g></g><g clip-path="url(#wclip)"><g transform="translate(0 1224) scale(1 -1)"><use href="#skyb"/></g></g><rect x="-12" y="612" width="1104" height="12" fill="#5a0d14" opacity="0.32"/><rect x="-12" y="612" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.06"/><rect x="-12" y="624" width="1104" height="12" fill="#5a0d14" opacity="0.32"/><rect x="-12" y="624" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.18"/><rect x="-12" y="636" width="1104" height="12" fill="#5a0d14" opacity="0.40"/><rect x="-12" y="636" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.05"/><rect x="-12" y="648" width="1104" height="12" fill="#5a0d14" opacity="0.40"/><rect x="-12" y="648" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.16"/><rect x="-12" y="660" width="1104" height="12" fill="#5a0d14" opacity="0.40"/><rect x="-12" y="660" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.26"/><rect x="-12" y="672" width="1104" height="12" fill="#5a0d14" opacity="0.48"/><rect x="-12" y="672" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.12"/><rect x="-12" y="684" width="1104" height="12" fill="#5a0d14" opacity="0.48"/><rect x="-12" y="684" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.23"/><rect x="-12" y="696" width="1104" height="12" fill="#5a0d14" opacity="0.56"/><rect x="-12" y="708" width="1104" height="12" fill="#5a0d14" opacity="0.56"/><rect x="-12" y="708" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.18"/><rect x="-12" y="720" width="1104" height="12" fill="#5a0d14" opacity="0.56"/><rect x="-12" y="720" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.31"/><rect x="-12" y="732" width="1104" height="12" fill="#5a0d14" opacity="0.64"/><rect x="-12" y="732" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.10"/><rect x="-12" y="744" width="1104" height="12" fill="#5a0d14" opacity="0.64"/><rect x="-12" y="744" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.26"/><rect x="-12" y="756" width="1104" height="12" fill="#5a0d14" opacity="0.64"/><rect x="-12" y="756" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.41"/><rect x="-12" y="768" width="1104" height="12" fill="#5a0d14" opacity="0.72"/><rect x="-12" y="768" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.16"/><rect x="-12" y="780" width="1104" height="12" fill="#5a0d14" opacity="0.72"/><rect x="-12" y="780" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.36"/><rect x="-12" y="792" width="1104" height="12" fill="#5a0d14" opacity="0.72"/><rect x="-12" y="792" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.56"/><rect x="-12" y="804" width="1104" height="12" fill="#5a0d14" opacity="0.80"/><rect x="-12" y="804" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.25"/><rect x="-12" y="816" width="1104" height="12" fill="#5a0d14" opacity="0.80"/><rect x="-12" y="816" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.53"/><rect x="-12" y="828" width="1104" height="12" fill="#5a0d14" opacity="0.80"/><rect x="-12" y="828" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.80"/><rect x="-12" y="840" width="1104" height="12" fill="#5a0d14" opacity="0.88"/><rect x="-12" y="840" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.44"/><rect x="-12" y="852" width="1104" height="12" fill="#5a0d14" opacity="0.88"/><rect x="-12" y="852" width="1104" height="12" fill="url(#d50_5a0d14)" opacity="0.89"/><rect x="-12" y="864" width="1104" height="12" fill="#5a0d14" opacity="0.96"/><rect x="-12" y="876" width="1104" height="12" fill="#5a0d14" opacity="0.96"/><g shape-rendering="crispEdges"><rect x="360" y="612" width="348" height="12" fill="url(#d50_f3d27a)" opacity="0.60"/><rect x="372" y="624" width="324" height="12" fill="url(#d50_f3d27a)" opacity="0.57"/><rect x="384" y="636" width="312" height="12" fill="url(#d50_f3d27a)" opacity="0.54"/><rect x="384" y="648" width="288" height="12" fill="url(#d50_f3d27a)" opacity="0.51"/><rect x="408" y="660" width="264" height="12" fill="url(#d50_f3d27a)" opacity="0.47"/><rect x="408" y="672" width="252" height="12" fill="url(#d50_f3d27a)" opacity="0.44"/><rect x="420" y="684" width="228" height="12" fill="url(#d25_f3d27a)" opacity="0.41"/><rect x="432" y="696" width="216" height="12" fill="url(#d25_f3d27a)" opacity="0.38"/><rect x="432" y="708" width="192" height="12" fill="url(#d25_f3d27a)" opacity="0.35"/><rect x="456" y="720" width="168" height="12" fill="url(#d25_f3d27a)" opacity="0.32"/><rect x="456" y="732" width="156" height="12" fill="url(#d25_f3d27a)" opacity="0.29"/><rect x="468" y="744" width="132" height="12" fill="url(#d25_f3d27a)" opacity="0.26"/><rect x="480" y="756" width="120" height="12" fill="url(#d25_f3d27a)" opacity="0.23"/><rect x="480" y="768" width="96" height="12" fill="url(#d25_f3d27a)" opacity="0.19"/><rect x="492" y="780" width="84" height="12" fill="url(#d25_f3d27a)" opacity="0.16"/><rect x="504" y="792" width="60" height="12" fill="url(#d25_f3d27a)" opacity="0.13"/><g clip-path="url(#rw0)" opacity="0.99"><use href="#archr" x="0"/></g><g clip-path="url(#rw1)" opacity="0.96"><use href="#archr" x="0"/></g><g clip-path="url(#rw2)" opacity="0.94"><use href="#archr" x="0"/></g><g clip-path="url(#rw3)" opacity="0.91"><use href="#archr" x="0"/></g><g clip-path="url(#rw4)" opacity="0.88"><use href="#archr" x="0"/></g><g clip-path="url(#rw5)" opacity="0.86"><use href="#archr" x="0"/></g><g clip-path="url(#rw6)" opacity="0.83"><use href="#archr" x="0"/></g><g clip-path="url(#rw7)" opacity="0.81"><use href="#archr" x="0"/></g><g clip-path="url(#rw8)" opacity="0.78"><use href="#archr" x="0"/></g><g clip-path="url(#rw9)" opacity="0.76"><use href="#archr" x="0"/></g><g clip-path="url(#rw10)" opacity="0.73"><use href="#archr" x="0"/></g><g clip-path="url(#rw11)" opacity="0.71"><use href="#archr" x="0"/></g><g clip-path="url(#rw12)" opacity="0.68"><use href="#archr" x="0"/></g><g clip-path="url(#rw13)" opacity="0.66"><use href="#archr" x="0"/></g><g clip-path="url(#rw14)" opacity="0.63"><use href="#archr" x="0"/></g><g clip-path="url(#rw15)" opacity="0.61"><use href="#archr" x="0"/></g><g clip-path="url(#rw16)" opacity="0.58"><use href="#archr" x="0"/></g><g clip-path="url(#rw17)" opacity="0.56"><use href="#archr" x="0"/></g><g clip-path="url(#rw18)" opacity="0.54"><use href="#archr" x="0"/></g><g clip-path="url(#rw19)" opacity="0.51"><use href="#archr" x="-6"/><use href="#archr" x="-12" opacity=".4"/></g><g clip-path="url(#rw20)" opacity="0.49"><use href="#archr" x="-6"/></g><g clip-path="url(#rw21)" opacity="0.47"><use href="#archr" x="-6"/></g><g clip-path="url(#rw22)" opacity="0.44"><use href="#archr" x="-6"/></g><g clip-path="url(#rw23)" opacity="0.42"><use href="#archr" x="-6"/></g><g clip-path="url(#rw24)" opacity="0.40"><use href="#archr" x="0"/><use href="#archr" x="6" opacity=".4"/></g><g clip-path="url(#rw25)" opacity="0.37"><use href="#archr" x="0"/></g><g clip-path="url(#rw26)" opacity="0.35"><use href="#archr" x="6"/><use href="#archr" x="12" opacity=".4"/></g><g clip-path="url(#rw27)" opacity="0.33"><use href="#archr" x="6"/></g><g clip-path="url(#rw28)" opacity="0.31"><use href="#archr" x="6"/></g><g clip-path="url(#rw29)" opacity="0.29"><use href="#archr" x="6"/></g><g clip-path="url(#rw30)" opacity="0.27"><use href="#archr" x="6"/></g><g clip-path="url(#rw31)" opacity="0.25"><use href="#archr" x="0"/><use href="#archr" x="-6" opacity=".4"/></g><g clip-path="url(#rw32)" opacity="0.23"><use href="#archr" x="0"/></g><g clip-path="url(#rw33)" opacity="0.21"><use href="#archr" x="-6"/><use href="#archr" x="-12" opacity=".4"/></g><g clip-path="url(#rw34)" opacity="0.19"><use href="#archr" x="-6"/></g><g clip-path="url(#rw35)" opacity="0.17"><use href="#archr" x="0"/><use href="#archr" x="6" opacity=".4"/></g><g clip-path="url(#rw36)" opacity="0.15"><use href="#archr" x="0"/></g><g clip-path="url(#rw37)" opacity="0.13"><use href="#archr" x="6"/><use href="#archr" x="12" opacity=".4"/></g><g clip-path="url(#rw38)" opacity="0.11"><use href="#archr" x="6"/></g><g clip-path="url(#rw39)" opacity="0.09"><use href="#archr" x="6"/></g><g clip-path="url(#rw40)" opacity="0.08"><use href="#archr" x="6"/></g><g clip-path="url(#rw41)" opacity="0.06"><use href="#archr" x="6"/></g><g clip-path="url(#rw42)" opacity="0.05"><use href="#archr" x="0"/><use href="#archr" x="-6" opacity=".4"/></g><g clip-path="url(#rw43)" opacity="0.04"><use href="#archr" x="-6"/><use href="#archr" x="-12" opacity=".4"/></g></g><g fill="#3a0810" opacity=".55" shape-rendering="crispEdges"><rect x="36" y="612" width="318" height="3"/><rect x="636" y="612" width="420" height="3"/></g><g shape-rendering="crispEdges"><rect x="564" y="618" width="30" height="3" fill="#f9efd2" opacity="0.80"/><rect x="486" y="630" width="36" height="3" fill="#f9efd2" opacity="0.77"/><rect x="534" y="642" width="24" height="3" fill="#f9efd2" opacity="0.74"/><rect x="528" y="654" width="36" height="3" fill="#f9efd2" opacity="0.71"/><rect x="492" y="666" width="24" height="3" fill="#f9efd2" opacity="0.67"/><rect x="552" y="678" width="30" height="3" fill="#f9efd2" opacity="0.64"/><rect x="492" y="690" width="24" height="3" fill="#f9efd2" opacity="0.61"/><rect x="540" y="702" width="24" height="3" fill="#f3d27a" opacity="0.57"/><rect x="516" y="714" width="24" height="3" fill="#f3d27a" opacity="0.54"/><rect x="516" y="726" width="18" height="3" fill="#f3d27a" opacity="0.50"/><rect x="540" y="732" width="24" height="3" fill="#f3d27a" opacity="0.49"/><rect x="504" y="750" width="18" height="3" fill="#f3d27a" opacity="0.43"/><rect x="540" y="768" width="18" height="3" fill="#f3d27a" opacity="0.38"/><rect x="528" y="798" width="18" height="3" fill="#f3d27a" opacity="0.29"/><rect x="528" y="816" width="12" height="3" fill="#f3d27a" opacity="0.23"/><rect x="528" y="846" width="12" height="3" fill="#f3d27a" opacity="0.13"/></g></g></svg>`;

const fresh = () => ({
  screen: 'home', stall: null, cat: null, q: '', chip: 'All', cart: [],
  modal: null, order: null, printStatus: null, undo: null,
  pending: null, focusItem: null,
  lastFocus: null, prevModal: '', prevKind: '', idleFrom: null, confirmFrom: null
});

let S = fresh();
let timers = {};
let uid = 0;
let orderSeq = 125;
let lastSwap = 0;
let printJob = 0;
const views = {};
const hooks = {};

const $ = id => document.getElementById(id);
const plural = (n, word) => `${word}${n === 1 ? '' : 's'}`;
const cartLabel = n => `Review order, ${n} ${plural(n, 'item')}`;
const peso = n => '₱' + n.toFixed(2);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const isCompact = () => window.matchMedia(`(max-width: ${MOBILE_MAX}px)`).matches;
const stallById = id => DATA.stalls.find(s => s.id === id);
const stallObj = () => stallById(S.stall);
const itemById = id => DATA.items.find(i => i.id === id);
const choicesTotal = cs => cs.reduce((sum, c) => sum + c.price, 0);
const unitPrice = l => l.price + choicesTotal(l.choices);
const optionText = l => l.choices.map(c => c.name).join(', ');
const markSwap = () => { lastSwap = performance.now(); };
const resetScroll = el => el.scrollTo({ top: 0, behavior: 'instant' });
const setPressed = (selector, value) =>
  document.querySelectorAll(selector).forEach(el => el.setAttribute('aria-pressed', el.dataset.v === value));

function calculateTotals() {
  return {
    total: S.cart.reduce((sum, l) => sum + unitPrice(l) * l.qty, 0),
    count: S.cart.reduce((sum, l) => sum + l.qty, 0)
  };
}

/* ---------- Customization helpers ---------- */
const defaultSel = item => Object.fromEntries(item.opts.map(g => [g.id, g.multi ? [] : [g.choices[0].id]]));
const selFromChoices = (item, choices) => {
  const sel = Object.fromEntries(item.opts.map(g => [g.id, []]));
  choices.forEach(c => sel[c.gid]?.push(c.cid));
  return sel;
};
const choicesFor = (item, sel) => item.opts.flatMap(g =>
  g.choices.filter(c => sel[g.id]?.includes(c.id)).map(c => ({ gid: g.id, cid: c.id, name: c.name, price: c.price })));
const lineKey = (itemId, choices, note) => JSON.stringify([itemId, choices.map(c => `${c.gid}:${c.cid}`).sort(), note]);
const snapshot = m => JSON.stringify([m.qty, Object.keys(m.sel).sort().map(g => [g, [...m.sel[g]].sort()]), m.note.trim()]);

/* ---------- Feedback and layout helpers ---------- */
function hideToast() {
  clearTimeout(timers.toast);
  $('toast').classList.remove('show');
  S.undo = null;
}

function toast(msg, undo) {
  const t = $('toast');
  const text = document.createElement('span');
  text.textContent = msg;
  t.replaceChildren(text);
  if (undo) {
    const btn = document.createElement('button');
    btn.className = 'toast-btn';
    btn.dataset.action = undo.action;
    btn.textContent = undo.label;
    t.append(btn);
  } else {
    S.undo = null;
  }
  t.classList.toggle('has-action', !!undo);
  t.classList.add('show');
  clearTimeout(timers.toast);
  timers.toast = setTimeout(hideToast, undo ? UNDO_MS : TOAST_MS);
}

function fitKiosk() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const fit = Math.min(w / KIOSK_W, h / KIOSK_H);
  const compact = w <= MOBILE_MAX;
  // Phones use the fluid mobile layout. Every other screen shows the same portrait canvas,
  // scaled proportionally and centered. Landscape screens keep a small margin around it.
  const scale = compact ? 1 : Math.min(MAX_SCALE, h > w ? fit : fit * 0.95);
  // The canvas is positioned on whole device pixels (never a half pixel) so its edges and
  // rounded corners stay crisp. When it fills the screen exactly, the corners are squared off.
  const root = document.documentElement;
  const dpr = window.devicePixelRatio || 1;
  const snap = v => Math.round(v * dpr) / dpr;
  root.style.setProperty('--kiosk-scale', +scale.toFixed(4));
  root.style.setProperty('--kiosk-x', `${snap((w - KIOSK_W * scale) / 2)}px`);
  root.style.setProperty('--kiosk-y', `${snap((h - KIOSK_H * scale) / 2)}px`);
  root.classList.toggle('is-fullbleed', !compact && Math.abs(KIOSK_W * scale - w) < 1.5 && Math.abs(KIOSK_H * scale - h) < 1.5);
}

function syncFabSafeArea() {
  const fab = $('fab');
  if (fab.hidden) return;
  const inset = parseFloat(getComputedStyle(fab).bottom) || 0;
  document.documentElement.style.setProperty('--fab-clear', `${inset + fab.offsetHeight}px`);
}

function syncFab() {
  const { count, total } = calculateTotals();
  const badge = $('cc');
  if (!badge) return;
  badge.textContent = count;
  $('cs').textContent = peso(total);
  $('fab').setAttribute('aria-label', cartLabel(count));
}

function renderStepper() {
  const bar = $('stepper');
  const n = STEP_OF[S.screen] || 0;
  bar.hidden = !n;
  bar.parentElement.classList.toggle('has-stepper', !!n);
  if (!n) return;
  if (!bar.firstElementChild) {
    bar.innerHTML = `<div class="step-text" aria-hidden="true"></div><ol class="segs">${STEP_NAMES.map(() => '<li class="seg"><span class="sr-only"></span></li>').join('')}</ol>`;
  }
  bar.setAttribute('aria-label', `Checkout progress, step ${n} of ${STEP_NAMES.length}`);
  bar.querySelector('.step-text').innerHTML = `<b>Step ${n} of ${STEP_NAMES.length}</b>`;
  bar.querySelectorAll('.seg').forEach((seg, i) => {
    const state = i + 1 < n ? 'done' : i + 1 === n ? 'on' : '';
    seg.className = state ? `seg is-${state}` : 'seg';
    if (state === 'on') seg.setAttribute('aria-current', 'step'); else seg.removeAttribute('aria-current');
    seg.firstElementChild.textContent = `${STEP_NAMES[i]}, ${state === 'done' ? 'completed' : state === 'on' ? 'current step' : 'upcoming'}`;
  });
}

function screenHead({ title, lede, back, center, ledeId, icon }) {
  return `<header class="screen-head${center ? ' is-center' : ''}">
    <div class="head-nav">${back ? `<button class="btn-quiet" data-action="${back}">${ic.back} Back</button>` : ''}</div>
    ${icon ? `<div class="head-icon" aria-hidden="true">${icon}</div>` : ''}
    <h1>${title}</h1>
    <p class="lede"${ledeId ? ` id="${ledeId}"` : ''}>${lede}</p>
  </header>`;
}

const emptyState = (icon, title, text) =>
  `<div class="empty"><div class="em">${icon}</div><h3>${title}</h3><p>${text}</p></div>`;

function renderScreen() {
  const fab = $('fab');
  const { count, total } = calculateTotals();
  fab.hidden = S.screen !== 'menu';
  fab.innerHTML = `<span class="fab-l">${ic.cart} Review Order <b id="cc">${count}</b></span><span class="fab-sum" id="cs">${peso(total)}</span>`;
  fab.setAttribute('aria-label', cartLabel(count));
  syncFabSafeArea();

  renderStepper();
  clearInterval(timers.hero);
  $('screen').innerHTML = views[S.screen]();
  hooks[S.screen]?.();
}

function go(screen) {
  markSwap();
  S.screen = screen;
  renderScreen();
  $('screen').scrollTop = 0;
  $('screen').focus({ preventScroll: true });
}

/* ---------- Modals and dialogs ---------- */
// The overlay is open while it carries .is-open. The scrim, the blur and the modal are all driven by
// that one class, so they enter and leave as a single coordinated transition (see styles.css).
const isModalOpen = () => $('overlay').classList.contains('is-open');

const setBackgroundInert = on => ['screen', 'stepper', 'fab'].forEach(id => { $(id).inert = on; });

// Every content modal has exactly one close control: the Close button in its header.
const modalHead = (title, action = 'close') =>
  `<div class="mhead"><h2>${title}</h2><button class="btn-round" data-action="${action}" aria-label="Close">${ic.close}</button></div>`;

function hideOverlay() {
  const overlay = $('overlay');
  overlay.hidden = true;
  overlay.classList.remove('is-open');
  overlay.querySelectorAll('.modal-ghost').forEach(g => g.remove());
  $('modal').innerHTML = '';
}

// When one modal replaces another, the old one is left behind as a frozen copy that dissolves away on
// top of the new one. The backdrop never moves, and nothing flashes in between.
function ghostOf(modal) {
  if (!modal.firstElementChild) return null;
  const ghost = modal.cloneNode(true);
  ['id', 'role', 'aria-modal', 'aria-labelledby', 'aria-describedby'].forEach(a => ghost.removeAttribute(a));
  ghost.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  ghost.querySelectorAll('[name]').forEach(el => el.removeAttribute('name'));
  ghost.classList.add('modal-ghost');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  Object.assign(ghost.style, {
    left: `${modal.offsetLeft}px`, top: `${modal.offsetTop}px`,
    width: `${modal.offsetWidth}px`, height: `${modal.offsetHeight}px`
  });
  ghost.scrolls = [...modal.querySelectorAll('.scroll')].map(el => el.scrollTop);
  return ghost;
}

function showModal(html, kind = 'content') {
  markSwap();
  const overlay = $('overlay');
  const modal = $('modal');
  const wasOpen = isModalOpen();
  clearTimeout(timers.modalHide);
  if (!wasOpen) S.lastFocus = document.activeElement;
  overlay.querySelectorAll('.modal-ghost').forEach(g => g.remove());
  const ghost = wasOpen ? ghostOf(modal) : null;

  modal.dataset.kind = kind;
  modal.innerHTML = html;

  const title = modal.querySelector('h2');
  if (title) {
    title.id = 'modalTitle';
    modal.setAttribute('aria-labelledby', 'modalTitle');
  }
  const msg = modal.querySelector('.dialog-msg');
  if (msg) {
    msg.id = 'modalMsg';
    modal.setAttribute('aria-describedby', 'modalMsg');
  } else {
    modal.removeAttribute('aria-describedby');
  }

  if (ghost) {
    overlay.append(ghost);
    [...ghost.querySelectorAll('.scroll')].forEach((el, i) => { el.scrollTop = ghost.scrolls[i] || 0; });
    ghost.addEventListener('animationend', () => ghost.remove(), { once: true });
  } else {
    // Show the overlay in its closed state first, then open it on the next frame so every part
    // transitions from the same starting point. If it was still closing, the motion simply reverses.
    overlay.hidden = false;
    void overlay.offsetWidth;
    overlay.classList.add('is-open');
  }
  setBackgroundInert(true);
  modal.querySelector('button,input')?.focus({ preventScroll: true });
}

function closeModal() {
  markSwap();
  S.modal = null;
  S.idleFrom = null;
  setBackgroundInert(false);
  const overlay = $('overlay');
  if (!overlay.hidden) {
    overlay.classList.remove('is-open');
    clearTimeout(timers.modalHide);
    timers.modalHide = setTimeout(hideOverlay, MODAL_OUT_MS);
  }
  S.lastFocus?.focus?.({ preventScroll: true });
}

function showDialog({ icon, tone = 'gold', title, message, extra = '', actions }) {
  showModal(`<div class="dialog">
    <div class="dialog-icon is-${tone}" aria-hidden="true">${icon}</div>
    <h2 class="dialog-title">${title}</h2>
    <p class="dialog-msg">${message}</p>
    ${extra}
    <div class="dialog-actions">${actions}</div>
  </div>`, 'dialog');
}

function confirmDialog(title, message, yes, yesAction, no = 'Keep Editing') {
  const open = isModalOpen();
  S.prevModal = open ? $('modal').innerHTML : '';
  S.prevKind = open ? $('modal').dataset.kind : '';
  S.confirmFrom = S.modal;
  showDialog({
    icon: ic.warn,
    tone: 'danger',
    title,
    message,
    actions: `<button class="btn-secondary btn-lg" data-action="confirm-no">${no}</button>
      <button class="btn-danger btn-lg" data-action="${yesAction}">${yes}</button>`
  });
}

/* ---------- Session and inactivity ---------- */
// Every path back to the start goes through here, so a new customer always gets a clean session.
function resetSession(next = 'home') {
  Object.values(timers).forEach(t => { clearTimeout(t); clearInterval(t); });
  timers = {};
  S = fresh();
  uid = 0;
  closeModal();
  hideToast();
  go(next);
}

function showIdleWarning() {
  let n = WARN_S;
  const modal = $('modal');
  S.idleFrom = isModalOpen() ? { html: modal.innerHTML, kind: modal.dataset.kind, modal: S.modal } : null;

  showDialog({
    icon: ic.clock,
    title: 'Still Ordering?',
    message: `Your order will be cleared in <b class="dialog-count"><span id="wc">${n}</span> <span id="wu">seconds</span></b> due to inactivity.`,
    extra: '<div class="dialog-timer" aria-hidden="true"><i id="wbar"></i></div>',
    actions: '<button class="btn-primary btn-lg" data-action="stay">Continue Ordering</button>'
  });

  const bar = $('wbar');
  const setBar = left => { bar.style.transform = `scaleX(${Math.max(0, left) / WARN_S})`; };
  void bar.offsetWidth;
  setBar(n - 1);

  timers.warnCd = setInterval(() => {
    n--;
    const count = $('wc');
    const unit = $('wu');
    if (count) count.textContent = n;
    if (unit) unit.textContent = plural(n, 'second');
    if ($('wbar')) setBar(n - 1);
    if (n <= 0) resetSession();
  }, 1000);
}

function idleReset() {
  clearTimeout(timers.idle);
  clearInterval(timers.warnCd);
  // The phone layout never wipes an order in progress. Only the kiosk layout resets on inactivity.
  if (isCompact()) return;
  if (S.screen === 'summary') timers.idle = setTimeout(() => resetSession(), SUMMARY_IDLE_MS);
  else if (S.screen !== 'home') timers.idle = setTimeout(showIdleWarning, IDLE_MS);
}

const ACTIONS = {
  'to-home': () => {
    if (!S.cart.length) return resetSession();
    confirmDialog('Clear Your Order?', `Going back to the start will clear your order from ${esc(stallObj().name)}.`, 'Clear and Exit', 'leave-yes', 'Keep Ordering');
  },
  'leave-yes': () => resetSession(),
  'to-stalls': () => go('stalls'),
  'to-menu': () => go(S.stall ? 'menu' : 'stalls'),
  'open-cart': () => go('cart'),
  'new-order': () => resetSession('stalls'),
  close: closeModal,
  stay: () => {
    const from = S.idleFrom;
    if (!from) return closeModal();
    S.idleFrom = null;
    showModal(from.html, from.kind);
    S.modal = from.modal;
    if (from.kind !== 'dialog') restoreModal();
  },
  'confirm-no': () => {
    const from = S.confirmFrom;
    if (!S.prevModal) return closeModal();
    showModal(S.prevModal, S.prevKind || 'content');
    if (from) {
      S.modal = from;
      from.busy = false;
      restoreModal();
    }
  }
};

/* ---------- Home ---------- */
views.home = () => `<section class="screen welcome">
    <div class="welcome-panel">
      <div class="welcome-intro">
        <p class="kicker">Welcome to</p>
        <h1 aria-label="PUPick">PUP<span>ick</span></h1>
        <div class="tagline" id="tagline">
          <p class="sr-only">${HERO_PHRASES.join(' ')}</p>
          <p class="tag-stage" aria-hidden="true">${HERO_PHRASES.map((p, k) => `<span class="tag-line" data-pos="${k}">${p}</span>`).join(' ')}</p>
          <ol class="segs hero-segs" aria-hidden="true">${HERO_PHRASES.map((_, k) => `<li class="seg${k ? '' : ' is-on'}"></li>`).join('')}</ol>
        </div>
      </div>
      ${HERO_ART}
    </div>
    <div class="welcome-actions">
      <button class="btn-primary btn-lg" data-action="start">Start Ordering</button>
      <div class="row">
        <button class="btn-ghost" data-action="help">How It Works</button>
      </div>
    </div>
  </section>`;

function startHeroMessage() {
  const box = $('tagline');
  if (!box) return;
  const lines = [...box.querySelectorAll('.tag-line')];
  const segs = [...box.querySelectorAll('.seg')];
  let i = 0;
  const paint = () => {
    lines.forEach((el, k) => { el.dataset.pos = (k - i + lines.length) % lines.length; });
    segs.forEach((el, k) => el.classList.toggle('is-on', k === i));
  };
  paint();
  timers.hero = setInterval(() => { i = (i + 1) % lines.length; paint(); }, HERO_DWELL_MS);
}

hooks.home = startHeroMessage;

function openHelp() {
  showModal(`${modalHead('How It Works')}
    <div class="modal-body scroll">
      <ol class="modal-list"><li><b>Pick a stall.</b> Tap Start Ordering, then choose a stall or search for a dish.</li><li><b>Pick a meal.</b> Add items, customize them, then review your order.</li><li><b>Pick it up.</b> Show your order summary to the staff, pay at the stall, and they will prepare your food.</li></ol>
      <p class="muted">Need help? Ask a staff member nearby.</p>
    </div>`);
}

Object.assign(ACTIONS, {
  start: () => resetSession('stalls'),
  help: openHelp
});

/* ---------- Stalls and search ---------- */
const hasFilters = () => !!S.q || S.chip !== 'All';

views.stalls = () => `<section class="screen">
  ${screenHead({ title: 'Choose a Stall', lede: 'Search for a dish or choose a stall to see its menu.', back: 'to-home' })}
  <div class="toolbar">
    <label class="search">${ic.search}<input id="q" type="search" value="${esc(S.q)}" placeholder="Search stalls or dishes…" aria-label="Search stalls or dishes" maxlength="40" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" inputmode="search"></label>
    <button class="btn-quiet" id="clearBtn" data-action="clear-filters"${hasFilters() ? '' : ' disabled'}>Clear Filters</button>
  </div>
  <div class="chips" role="group" aria-label="Filter stalls by category">${DATA.chips.map(c =>
    `<button class="chip" data-action="chip" data-v="${esc(c)}" aria-pressed="${c === S.chip}">${esc(c)}</button>`).join('')}</div>
  <p class="sr-only" id="resultsMsg" role="status"></p>
  <div id="stallGrid" class="scroll bleed"></div>
</section>`;

function stallCard(s) {
  const n = S.stall === s.id ? calculateTotals().count : 0;
  const label = `${n ? 'Continue order at' : 'View menu for'} ${esc(s.name)}`;
  return `<article class="stall">
    ${tile(s)}
    <div class="stall-info">
      <h3>${esc(s.name)}</h3>
      <p class="muted">${esc(s.desc)}</p>
      <div class="meta"><span class="muted">${esc(s.cat)}</span><span class="badge">${esc(s.prep)} min prep</span>${n ? `<span class="badge is-cart">${n} ${plural(n, 'item')} in your order</span>` : ''}</div>
    </div>
    <button class="btn-primary" data-action="stall" data-v="${s.id}" aria-label="${label}">${n ? 'Continue Order' : 'View Menu'}</button>
  </article>`;
}

function dishCard(i) {
  const s = stallById(i.stallId);
  return `<article class="stall is-dish">
    ${tile(s)}
    <div class="stall-info">
      <h3>${esc(i.name)}</h3>
      <p class="muted">at <b>${esc(s.name)}</b> · ${esc(i.cat)}</p>
      <div class="meta"><span class="price">${peso(i.price)}</span>${i.opts.length ? '<span class="badge">Customizable</span>' : ''}</div>
    </div>
    <button class="btn-primary" data-action="goto-item" data-v="${i.id}" aria-label="View ${esc(i.name)} in the ${esc(s.name)} menu">View in Menu</button>
  </article>`;
}

function renderStalls() {
  const raw = S.q.trim();
  const q = norm(raw);
  const stalls = DATA.stalls.filter(s => S.chip === 'All' || s.tags.includes(S.chip));
  const grid = $('stallGrid');
  let html;
  let msg;

  if (!q) {
    html = `<div class="stall-list">${stalls.map(stallCard).join('')}</div>`;
    msg = `${stalls.length} ${plural(stalls.length, 'stall')} shown`;
  } else {
    const ids = new Set(stalls.map(s => s.id));
    const stallHits = stalls.filter(s => norm(`${s.name} ${s.cat} ${s.desc}`).includes(q));
    const rank = i => (norm(i.name).includes(q) ? 0 : 1);
    const dishHits = DATA.items
      .filter(i => ids.has(i.stallId) && norm(`${i.name} ${i.cat} ${i.desc}`).includes(q))
      .sort((a, b) => rank(a) - rank(b));
    html = (stallHits.length ? `<h2 class="list-head">Stalls</h2><div class="stall-list">${stallHits.map(stallCard).join('')}</div>` : '')
      + (dishHits.length ? `<h2 class="list-head">Dishes</h2><div class="stall-list">${dishHits.map(dishCard).join('')}</div>` : '');
    if (!html) html = emptyState(ic.search, 'Nothing found', `No stalls or dishes match “${esc(raw)}”. Try another word or clear the filters.`);
    msg = `${stallHits.length} ${plural(stallHits.length, 'stall')} and ${dishHits.length} ${plural(dishHits.length, 'dish')} found`;
  }

  grid.innerHTML = html;
  $('resultsMsg').textContent = msg;
  $('clearBtn').disabled = !hasFilters();
  resetScroll(grid);
}

hooks.stalls = renderStalls;

function openStall(id, { cat = null, item = null } = {}) {
  if (S.cart.length && S.stall && S.stall !== id) {
    S.pending = { id, cat, item };
    return confirmDialog('Switch Stall?', `Your order has items from ${esc(stallObj().name)}. Switching stalls will clear it.`, 'Switch Stall', 'switch-stall', 'Keep Order');
  }
  enterStall(id, cat, item);
}

function enterStall(id, cat, item) {
  if (S.stall !== id) { S.stall = id; S.cat = null; }
  const s = stallObj();
  const has = name => s.cats.some(c => c.name === name);
  S.cat = has(cat) ? cat : has(S.cat) ? S.cat : s.cats[0].name;
  S.focusItem = item;
  go('menu');
}

Object.assign(ACTIONS, {
  stall: v => openStall(+v),
  'goto-item': v => {
    const it = itemById(v);
    if (it) openStall(it.stallId, { cat: it.cat, item: it.id });
  },
  'switch-stall': () => {
    const p = S.pending;
    S.pending = null;
    S.cart = [];
    S.undo = null;
    S.stall = null;
    closeModal();
    if (p) enterStall(p.id, p.cat, p.item);
  },
  chip: v => {
    S.chip = v;
    setPressed('.chip', v);
    renderStalls();
  },
  'clear-filters': () => {
    if (!hasFilters()) return;
    const refocus = document.activeElement === $('clearBtn');
    S.q = '';
    S.chip = 'All';
    const q = $('q');
    if (q) q.value = '';
    setPressed('.chip', 'All');
    renderStalls();
    document.querySelector('.chips')?.scrollTo({ left: 0 });
    // The button disables itself once filters are cleared, so keep keyboard focus on the default chip.
    if (refocus) document.querySelector('.chip[data-v="All"]')?.focus({ preventScroll: true });
  }
});

/* ---------- Menu ---------- */
views.menu = () => {
  const s = stallObj();
  return `<section class="screen">
    ${screenHead({ title: esc(s.name), lede: `${esc(s.desc)}. Usually ${esc(s.prep)} min to prepare once you have paid at the stall.`, back: 'to-stalls' })}
    <div class="menu">
      <nav class="cats" aria-label="Menu categories">${s.cats.map(c =>
        `<button class="cat" data-action="cat" data-v="${esc(c.name)}" aria-pressed="${c.name === S.cat}">${esc(c.name)}</button>`).join('')}</nav>
      <div id="menuGrid" class="grid scroll pad-fab"></div>
    </div>
  </section>`;
};

function renderMenu() {
  const s = stallObj();
  const cat = s.cats.find(c => c.name === S.cat) || s.cats[0];
  const grid = $('menuGrid');
  grid.innerHTML = cat.items.map(i => `<article class="item" data-item="${i.id}">
      ${tile(s)}
      <div class="body">
        <h3>${esc(i.name)}</h3>
        <p class="muted">${esc(i.desc)}</p>
        <span class="price">${peso(i.price)}</span>
        <button class="btn-tonal btn-block" data-action="item" data-v="${i.id}" aria-label="${i.opts.length ? 'Customize' : 'Add'} ${esc(i.name)}">${i.opts.length ? 'Customize' : `${ic.plus} Add`}</button>
      </div>
    </article>`).join('');
  resetScroll(grid);

  if (S.focusItem) {
    const el = grid.querySelector(`[data-item="${S.focusItem}"]`);
    S.focusItem = null;
    if (el) {
      grid.scrollTo({ top: Math.max(0, el.offsetTop - 16), behavior: 'instant' });
      el.classList.add('is-found');
      clearTimeout(timers.found);
      timers.found = setTimeout(() => el.classList.remove('is-found'), FOUND_MS);
    }
  }
}

hooks.menu = renderMenu;

/* ---------- Item customization modal ---------- */
const optionGroup = g => `<div class="modal-section" role="${g.multi ? 'group' : 'radiogroup'}" aria-labelledby="og-${g.id}">
    <h3 id="og-${g.id}">${esc(g.label)} <span class="muted">${g.multi ? 'Optional' : 'Choose one'}</span></h3>
    <div class="opts">${g.choices.map(c => `<label class="opt"><input type="${g.multi ? 'checkbox' : 'radio'}" name="og-${g.id}" data-g="${g.id}" value="${esc(c.id)}"><span class="opt-name">${esc(c.name)}</span>${c.price ? `<span class="opt-price">+₱${c.price}</span>` : ''}</label>`).join('')}</div>
  </div>`;

function openItemModal(item, line = null) {
  const m = {
    item,
    qty: line ? line.qty : 1,
    sel: line ? selFromChoices(item, line.choices) : defaultSel(item),
    note: line ? line.note : '',
    editUid: line ? line.uid : null,
    busy: false,
    snap: ''
  };
  m.snap = snapshot(m);
  S.modal = m;
  showModal(`${modalHead(esc(item.name), 'modal-close')}
    <div class="modal-body scroll">
      ${tile(stallById(item.stallId), 'modal-ph')}
      <div class="modal-section item-info"><p class="muted">${esc(item.desc)}</p><p class="price">${peso(item.price)}</p></div>
      <div class="modal-section qty-row">
        <h3 id="qtyLabel">Quantity</h3>
        <div class="step" role="group" aria-labelledby="qtyLabel">
          <button id="qDec" data-action="mq-" aria-label="Decrease quantity">−</button>
          <output id="mq" aria-live="polite">1</output>
          <button id="qInc" data-action="mq+" aria-label="Increase quantity">+</button>
        </div>
      </div>
      ${item.opts.length ? `<div class="opt-groups">${item.opts.map(optionGroup).join('')}</div>` : ''}
      <div class="modal-section field">
        <label for="note"><h3>Order Notes <span class="muted">Optional</span></h3></label>
        <textarea id="note" rows="2" maxlength="120" placeholder="Example: no onions, sauce on the side" enterkeyhint="done" autocapitalize="sentences"></textarea>
      </div>
    </div>
    <div class="modal-foot"><button class="btn-primary btn-lg" id="addBtn" data-action="add-cart"></button></div>`);
  restoreModal();
}

function updateModal() {
  const m = S.modal;
  if (!m?.item) return;
  const unit = m.item.price + choicesTotal(choicesFor(m.item, m.sel));
  $('mq').textContent = m.qty;
  $('qDec').disabled = m.qty <= 1;
  $('qInc').disabled = m.qty >= MAX_QTY;
  $('addBtn').textContent = `${m.editUid ? 'Save Changes' : 'Add to Order'} · ${peso(unit * m.qty)}`;
}

function restoreModal() {
  const m = S.modal;
  if (!m?.item) return;
  document.querySelectorAll('#modal input[data-g]').forEach(input => {
    input.checked = m.sel[input.dataset.g]?.includes(input.value) ?? false;
  });
  const note = $('note');
  if (note) note.value = m.note;
  updateModal();
}

function changeModalQty(delta) {
  const m = S.modal;
  if (!m?.item) return;
  m.qty = Math.min(MAX_QTY, Math.max(1, m.qty + delta));
  updateModal();
}

function commitModal() {
  const m = S.modal;
  if (!m?.item || m.busy) return;
  m.busy = true;
  $('addBtn').disabled = true;
  const choices = choicesFor(m.item, m.sel);
  const note = m.note.trim();
  closeModal();
  if (m.editUid) saveEdit(m, choices, note);
  else pushToCart(m.item, m.qty, choices, note);
}

/* ---------- Order (cart) ---------- */
function pushToCart(item, qty, choices, note) {
  const key = lineKey(item.id, choices, note);
  const existing = S.cart.find(l => l.key === key);
  let capped = false;
  if (existing) {
    capped = existing.qty + qty > MAX_QTY;
    existing.qty = Math.min(MAX_QTY, existing.qty + qty);
  } else {
    S.cart.push({ uid: ++uid, key, id: item.id, name: item.name, price: item.price, qty: Math.min(qty, MAX_QTY), choices, note });
  }
  syncFab();
  toast(capped ? `Limit of ${MAX_QTY} per item reached` : `${item.name} added to your order`);
}

function saveEdit(m, choices, note) {
  const line = S.cart.find(l => l.uid === m.editUid);
  if (!line) return pushToCart(m.item, m.qty, choices, note);
  const key = lineKey(m.item.id, choices, note);
  const twin = S.cart.find(l => l.key === key && l.uid !== line.uid);
  let focus = `[data-action="edit"][data-v="${line.uid}"]`;
  if (twin) {
    twin.qty = Math.min(MAX_QTY, twin.qty + m.qty);
    S.cart = S.cart.filter(l => l !== line);
    focus = `[data-action="edit"][data-v="${twin.uid}"]`;
  } else {
    Object.assign(line, { key, qty: m.qty, choices, note });
  }
  renderCart(focus);
  toast('Item updated');
}

function changeQty(id, delta) {
  const line = S.cart.find(l => l.uid === +id);
  if (!line) return;
  line.qty = Math.min(MAX_QTY, Math.max(1, line.qty + delta));
  renderCart(`[data-action="${delta > 0 ? 'inc' : 'dec'}"][data-v="${line.uid}"]`);
}

views.cart = () => `<section class="screen">
  ${screenHead({ title: 'Your Order', lede: 'Review your order before confirming.', back: 'to-menu', ledeId: 'cartLede' })}
  <div id="cartView" class="split"></div>
</section>`;

function renderCart(focusSel) {
  const view = $('cartView');
  if (!view) return;
  const prevTop = view.querySelector('.cart-lines')?.scrollTop || 0;
  const { count, total } = calculateTotals();
  const s = stallObj();

  const lines = S.cart.map(l => {
    const item = itemById(l.id);
    const name = esc(l.name);
    const opts = optionText(l);
    return `<div class="line">
      ${tile(s)}
      <div class="line-info">
        <b>${name}</b>
        ${opts ? `<div class="muted">${esc(opts)}</div>` : ''}
        ${l.note ? `<div class="muted">Note: “${esc(l.note)}”</div>` : ''}
        <div class="muted">${peso(unitPrice(l))} each</div>
      </div>
      <button class="btn-round" data-action="remove" data-v="${l.uid}" aria-label="Remove ${name} from your order">${ic.close}</button>
      <div class="line-ctl">
        <div class="step">
          <button data-action="dec" data-v="${l.uid}" aria-label="Decrease quantity of ${name}"${l.qty <= 1 ? ' disabled' : ''}>−</button>
          <output>${l.qty}</output>
          <button data-action="inc" data-v="${l.uid}" aria-label="Increase quantity of ${name}"${l.qty >= MAX_QTY ? ' disabled' : ''}>+</button>
        </div>
        ${item?.opts.length ? `<button class="btn-tonal btn-sm" data-action="edit" data-v="${l.uid}" aria-label="Edit ${name}">Edit</button>` : ''}
        <span class="line-total">${peso(unitPrice(l) * l.qty)}</span>
      </div>
    </div>`;
  }).join('');

  $('cartLede').textContent = count
    ? `${count} ${plural(count, 'item')} from ${s.name}. Check everything before you confirm.`
    : 'Your order is empty.';

  view.innerHTML = `<div class="card cart-items">
      <h2>Your Items</h2>
      <div class="cart-lines scroll">${lines || emptyState(ic.cart, 'Your order is empty', 'Add an item from the menu to get started.')}</div>
    </div>
    <aside class="card cart-summary">
      <dl><div class="sum"><dt>Estimated Preparation<small>Starts after you pay at the stall</small></dt><dd>${esc(s.prep)} min</dd></div></dl>
      <p class="notice">Next you'll get an order summary to show at ${esc(s.name)}. Pay there, and the staff will confirm your wait.</p>
      <dl><div class="sum tot"><dt>Total</dt><dd>${peso(total)}</dd></div></dl>
    </aside>
    <div class="row actions">
      <button class="btn-secondary btn-lg" data-action="to-menu">Back to Menu</button>
      <button class="btn-primary btn-lg" data-action="confirm"${count ? '' : ' disabled'}>Confirm Order</button>
    </div>`;

  const list = view.querySelector('.cart-lines');
  if (list) list.scrollTop = prevTop;
  if (focusSel) {
    let el = view.querySelector(focusSel);
    if (el?.disabled) el = el.closest('.step')?.querySelector('button:not(:disabled)');
    el?.focus({ preventScroll: true });
  }
}

hooks.cart = () => renderCart();

Object.assign(ACTIONS, {
  cat: v => {
    S.cat = v;
    setPressed('.cat', v);
    renderMenu();
  },
  item: id => {
    const it = itemById(id);
    if (!it) return;
    if (it.opts.length) openItemModal(it);
    else pushToCart(it, 1, [], '');
  },
  'mq+': () => changeModalQty(1),
  'mq-': () => changeModalQty(-1),
  'add-cart': commitModal,
  'modal-close': () => {
    const m = S.modal;
    if (m?.item && snapshot(m) !== m.snap) confirmDialog('Discard Changes?', 'Your changes to this item will be lost.', 'Discard Changes', 'discard');
    else closeModal();
  },
  discard: closeModal,
  inc: id => changeQty(id, 1),
  dec: id => changeQty(id, -1),
  edit: id => {
    const line = S.cart.find(l => l.uid === +id);
    const item = line && itemById(line.id);
    if (item) openItemModal(item, line);
  },
  remove: id => {
    const index = S.cart.findIndex(l => l.uid === +id);
    if (index < 0) return;
    const [line] = S.cart.splice(index, 1);
    const next = S.cart[index] || S.cart[index - 1];
    renderCart(next ? `[data-action="remove"][data-v="${next.uid}"]` : '[data-action="to-menu"]');
    toast('Item removed from your order', { action: 'undo-remove', label: 'Undo' });
    S.undo = { line, index };
  },
  'undo-remove': () => {
    const u = S.undo;
    if (!u) return;
    S.undo = null;
    const twin = S.cart.find(l => l.key === u.line.key);
    if (twin) twin.qty = Math.min(MAX_QTY, twin.qty + u.line.qty);
    else S.cart.splice(Math.min(u.index, S.cart.length), 0, u.line);
    syncFab();
    if (S.screen === 'cart') renderCart(`[data-action="remove"][data-v="${(twin || u.line).uid}"]`);
    toast('Item restored');
  },
  confirm: () => confirmOrder()
});

/* ---------- Order summary ---------- */
// Nothing is sent to a stall. The summary is generated on the kiosk and held in memory so it
// stays on screen whether or not printing works.
function confirmOrder() {
  if (!S.cart.length) return;
  const s = stallObj();
  const { total, count } = calculateTotals();
  S.order = {
    ref: `${s.code}-${++orderSeq}`,
    stall: s.name,
    prep: s.prep,
    total,
    count,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    lines: S.cart.map(l => ({ ...l, choices: l.choices.map(c => ({ ...c })) }))
  };
  S.cart = [];
  S.undo = null;
  S.printStatus = null;
  go('summary');
}

views.summary = () => {
  const o = S.order;
  const lines = o.lines.map(l => {
    const detail = [optionText(l), l.note && `Note: ${l.note}`].filter(Boolean).join(' · ');
    return `<div class="sum-line">
      <span class="qty">${l.qty}×</span>
      <div><b>${esc(l.name)}</b>${detail ? `<div class="muted">${esc(detail)}</div>` : ''}</div>
      <span class="amt">${peso(unitPrice(l) * l.qty)}</span>
    </div>`;
  }).join('');

  return `<section class="screen is-centered">
    ${screenHead({ title: 'Your Order Summary', lede: `Show this to the staff at ${esc(o.stall)} to pay and place your order.`, center: true, icon: `<div class="tick">${ic.check}</div>` })}
    <div class="confirm stage">
      <div class="card order-card">
        <span class="fact-label">Order Reference</span>
        <b class="order-no selectable">${esc(o.ref)}</b>
      </div>
      <div class="card pay-facts">
        <div class="pay-fact"><span class="fact-label">Stall</span><b class="fact-value">${esc(o.stall)}</b></div>
        <div class="pay-fact"><span class="fact-label">Time</span><b class="fact-value">${esc(o.time)}</b></div>
        <div class="pay-fact"><span class="fact-label">Estimated Prep</span><b class="fact-value">${esc(o.prep)} min</b><span class="muted">Starts after you pay</span></div>
      </div>
      <div class="card order-lines selectable">
        ${lines}
        <dl><div class="sum tot"><dt>Total</dt><dd>${peso(o.total)}</dd></div></dl>
      </div>
      <div class="sum-actions" id="sumActions"></div>
    </div>
  </section>`;
};

const PRINT_LABELS = { printing: 'Printing…', error: 'Retry Printing', done: 'Print Again' };

// The print button is rendered once and updated in place. Printing changes its label and pressed
// state only, so nothing around it is inserted, resized or moved.
function renderSummary() {
  const box = $('sumActions');
  if (!box) return;
  box.innerHTML = `<div class="done-actions">
      <button class="btn-secondary btn-lg kiosk-only" id="printBtn" data-action="print">Print Slip</button>
      <button class="btn-primary btn-lg" data-action="new-order">Start New Order</button>
    </div>
    <p class="muted kiosk-only">This screen clears itself after a minute of inactivity.</p>`;
  syncPrintButton();
}

function syncPrintButton() {
  const btn = $('printBtn');
  if (!btn) return;
  const printing = S.printStatus === 'printing';
  btn.textContent = PRINT_LABELS[S.printStatus] || 'Print Slip';
  ['aria-busy', 'aria-disabled'].forEach(attr => {
    if (printing) btn.setAttribute(attr, 'true'); else btn.removeAttribute(attr);
  });
}

hooks.summary = renderSummary;

// Simulated printer: replace the timeout with the real print call when hardware is connected.
// A failed or skipped print never affects the order summary on screen.
function simulatePrinting() {
  if (S.screen !== 'summary' || S.printStatus === 'printing') return;
  S.printStatus = 'printing';
  syncPrintButton();
  const job = ++printJob;
  clearTimeout(timers.print);
  timers.print = setTimeout(() => finishPrinting(job), PRINT_MS);
}

// The result is announced once per print job, and only after the printer has finished.
function finishPrinting(job) {
  if (job !== printJob || S.screen !== 'summary' || S.printStatus !== 'printing') return;
  const ok = Math.random() >= PRINT_FAIL_RATE;
  S.printStatus = ok ? 'done' : 'error';
  syncPrintButton();
  // Keep keyboard focus on the print button so it is restored there when the modal closes.
  $('printBtn')?.focus({ preventScroll: true });
  if (ok) {
    showDialog({
      icon: ic.check,
      tone: 'ok',
      title: 'Slip Printed',
      message: 'Your order slip is ready. Please take it with you.',
      actions: '<button class="btn-primary btn-lg" data-action="close">Done</button>'
    });
  } else {
    showDialog({
      icon: ic.warn,
      tone: 'danger',
      title: 'Couldn\'t Print Your Slip',
      message: 'Please try again. Your order reference is still shown on this screen.',
      actions: `<button class="btn-secondary btn-lg" data-action="close">Close</button>
        <button class="btn-primary btn-lg" data-action="print-retry">Try Again</button>`
    });
  }
}

Object.assign(ACTIONS, {
  print: simulatePrinting,
  'print-retry': () => {
    closeModal();
    simulatePrinting();
  }
});

/* ---------- Events ---------- */
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if (!btn || btn.disabled || performance.now() - lastSwap < SWAP_LOCK_MS) return;
  const { action, v } = btn.dataset;
  if (!Object.hasOwn(ACTIONS, action)) return;
  ACTIONS[action](v);
  idleReset();
});

document.addEventListener('keydown', e => {
  // Enter in the search box closes the touchscreen keyboard.
  if (e.key === 'Enter' && e.target.id === 'q') {
    e.target.blur();
    return;
  }
  if (!isModalOpen()) return;
  const modal = $('modal');

  if (e.key === 'Escape') {
    e.preventDefault();
    modal.querySelector('[data-action="modal-close"],[data-action="close"],[data-action="confirm-no"],[data-action="stay"]')?.click();
  }

  if (e.key === 'Tab') {
    const focusable = [...modal.querySelectorAll('button:not(:disabled),input,textarea')];
    if (!focusable.length) return;
    const i = focusable.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) {
      e.preventDefault();
      focusable.at(-1).focus();
    } else if (!e.shiftKey && i === focusable.length - 1) {
      e.preventDefault();
      focusable[0].focus();
    }
  }
});

['pointerdown', 'keydown', 'input'].forEach(type =>
  document.addEventListener(type, () => {
    if (!isModalOpen() || !$('wc')) idleReset();
  }, true));

document.addEventListener('input', ({ target }) => {
  if (target.id === 'q') {
    S.q = target.value;
    renderStalls();
  } else if (target.id === 'note' && S.modal) {
    S.modal.note = target.value;
  }
});

document.addEventListener('change', ({ target }) => {
  const g = target.dataset?.g;
  const m = S.modal;
  if (!g || !m?.item) return;
  if (target.type === 'radio') {
    m.sel[g] = [target.value];
  } else {
    const picked = new Set(m.sel[g]);
    if (target.checked) picked.add(target.value); else picked.delete(target.value);
    m.sel[g] = [...picked];
  }
  updateModal();
});

// When a touchscreen keyboard opens, keep the notes field visible inside its scrolling panel.
document.addEventListener('focusin', ({ target }) => {
  if (!target.matches?.('textarea')) return;
  setTimeout(() => {
    const box = target.closest('.scroll');
    if (!box || document.activeElement !== target) return;
    const boxRect = box.getBoundingClientRect();
    const k = boxRect.height / box.offsetHeight || 1;
    const over = (target.getBoundingClientRect().bottom - boxRect.bottom) / k + 24;
    if (over > 0) box.scrollTop += over;
  }, 300);
});

// Long-press menus stay blocked on the kiosk only, so phone users can select and copy their reference.
document.addEventListener('contextmenu', e => { if (!isCompact()) e.preventDefault(); });

let fitFrame = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(fitFrame);
  fitFrame = requestAnimationFrame(() => { fitKiosk(); syncFabSafeArea(); });
});

fitKiosk();
renderScreen();
if ('ResizeObserver' in window) new ResizeObserver(syncFabSafeArea).observe($('fab'));
