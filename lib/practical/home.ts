import {
  area,
  check,
  count,
  define,
  fmt,
  line,
  money,
  num,
  pairs,
  quantity,
  rows,
  sum,
} from './model';
const length = (label: string, v: number) => num(label, v, 0.001, 100000);
const waste = num('Extra material (%)', 10, 0, 100);
const rate = num('Price per kWh', 0.18, 0, 1000);
const inches = (n: number) => fmt(n) + ' in';
export const home = [
  define(
    'math',
    'recipe-scaler',
    'Recipe Scaler',
    'kitchen portions servings fractions',
    'Resize an entire ingredient list for a different number of servings.',
    'Start each line with a quantity such as 1 1/2. Cooking times and temperatures stay separate.',
    {
      from: count('Original servings', 4),
      to: count('Wanted servings', 6),
      list: area('Ingredients', '1 1/2 cups flour\n2 eggs\n1/4 tsp salt'),
    },
    ({ from, to, list }) =>
      rows(list)
        .map((x) => {
          const match = /^(\d+ \d+\/\d+|\d+\/\d+|[\d.]+)\s+(.+)$/.exec(x);
          check(match, 'Add a quantity and ingredient to each line.');
          return fmt((quantity(match[1]!) * +to) / +from) + ' ' + match[2];
        })
        .join('\n'),
  ),
  define(
    'text',
    'grocery-combiner',
    'Grocery List Combiner',
    'shopping kitchen groceries meal',
    'Combine groceries across recipes and total matching units.',
    'Use ingredient, unit, amount per line. Matching ignores case and keeps different units separate.',
    {
      list: area('Shopping lists', 'Oats, g, 250\nMilk, cups, 1 1/2\noats, g, 100\nMilk, cups, 2'),
    },
    ({ list }) => {
      const totals = new Map<string, number>();
      for (const [key, n] of pairs(list)) {
        const parts = key
          .toLowerCase()
          .split(',')
          .map((x) => x.trim());
        check(
          parts.length === 2 && parts.every(Boolean),
          'Include an ingredient, unit and quantity.',
        );
        const id = parts.join(', ');
        totals.set(id, (totals.get(id) || 0) + n);
      }
      return [...totals]
        .sort()
        .map(([key, n]) => '[ ] ' + key.replace(', ', '  ' + fmt(n) + ' '))
        .join('\n');
    },
  ),
  define(
    'math',
    'bread-formula',
    'Bread Dough Formula',
    'baker hydration sourdough loaf',
    'Work backwards from loaf weight to flour, water, salt and yeast.',
    'Percentages are relative to flour weight. Target weight is before baking. This assumes straight dough without a starter.',
    {
      loaves: count('Loaves', 2),
      weight: length('Dough per loaf (g)', 750),
      water: num('Hydration (%)', 70, 1, 200),
      salt: num('Salt (%)', 2, 0, 20),
      yeast: num('Yeast (%)', 1, 0, 20),
    },
    ({ loaves, weight, water, salt, yeast }) => {
      const f = (+loaves * +weight) / (100 + +water + +salt + +yeast);
      return Object.entries({ Flour: 100, Water: +water, Salt: +salt, Yeast: +yeast })
        .map(([k, v]) => k + '   ' + (f * v).toFixed(1) + ' g')
        .join('\n');
    },
  ),
  define(
    'math',
    'coffee-brew-ratio',
    'Coffee Brew Planner',
    'coffee pour-over water beans',
    'Plan grounds and water for a batch, allowing for water retained by the grounds.',
    'Ratio is grams of water per gram of coffee. Adjust retained water for your filter and use 1 g per mL for the drink estimate.',
    {
      cups: count('Cups', 2),
      size: length('Drink per cup (mL)', 210),
      ratio: num('Brew ratio (1 to ...)', 16, 1, 50),
      retained: num('Water retained (g/g)', 2, 0, 10),
    },
    ({ cups, size, ratio, retained }) => {
      check(+ratio > +retained, 'Brew ratio must exceed water retained.');
      const g = (+cups * +size) / (+ratio - +retained);
      return (
        'Grounds   ' +
        fmt(g) +
        ' g\nWater   ' +
        fmt(g * +ratio) +
        ' g\nExpected drink   ' +
        fmt(+cups * +size) +
        ' mL'
      );
    },
  ),
  define(
    'math',
    'paint-shopping-list',
    'Room Paint Estimator',
    'walls decorating renovation coverage',
    'Estimate cans of paint after subtracting doors and windows.',
    'Use metres for a rectangular room. Coverage is per litre for one coat. The ceiling is excluded.',
    {
      l: length('Length (m)', 5),
      w: length('Width (m)', 4),
      h: length('Height (m)', 2.5),
      omit: num('Openings (m²)', 5),
      coats: count('Coats', 2, 20),
      coverage: length('Coverage (m²/L)', 10),
      can: length('Can size (L)', 5),
    },
    ({ l, w, h, omit, coats, coverage, can }) => {
      const area = 2 * (+l + +w) * +h - +omit;
      check(area > 0, 'Openings exceed or cover the entire wall area.');
      const litres = (area * +coats) / +coverage;
      return (
        Math.ceil(litres / +can) +
        ' cans\nPaint   ' +
        fmt(litres) +
        ' L\nWall area   ' +
        fmt(area) +
        ' m²'
      );
    },
  ),
  define(
    'math',
    'tile-layout',
    'Tile Layout Planner',
    'floor boxes grout renovation',
    'Plan rows, columns, edge cuts and boxes for a straight tile grid.',
    'Millimetres throughout. Start with a full tile at one corner. Each cut uses a new tile. No perimeter gap is deducted.',
    {
      w: length('Floor width (mm)', 3100),
      h: length('Floor length (mm)', 4100),
      a: length('Tile width (mm)', 300),
      b: length('Tile length (mm)', 600),
      gap: num('Joint (mm)', 3, 0, 100),
      box: count('Tiles per box', 8),
      waste,
    },
    ({ w, h, a, b, gap, box, waste }) => {
      const axis = (span: number, tile: number) => {
        const n = Math.ceil(span / (tile + +gap));
        return [n, span - (n - 1) * (tile + +gap)] as const;
      };
      const [x, last] = axis(+w, +a),
        [y, end] = axis(+h, +b);
      const tiles = Math.ceil((x * y * (100 + +waste)) / 100);
      return (
        Math.ceil(tiles / +box) +
        ' boxes for ' +
        tiles +
        ' tiles\n' +
        x +
        ' columns × ' +
        y +
        ' rows\nLast column   ' +
        fmt(last) +
        ' mm\nLast row   ' +
        fmt(end) +
        ' mm'
      );
    },
  ),
  define(
    'math',
    'garden-bed-fill',
    'Raised Bed Soil Mix',
    'garden compost mulch volume',
    'Divide a bed fill between soil and compost and round up to whole bags.',
    'Use inside measurements and the depth still to fill. Volumes are loose estimates before settling.',
    {
      w: length('Width (cm)', 100),
      l: length('Length (cm)', 200),
      d: length('Fill depth (cm)', 25),
      share: num('Compost (%)', 30, 0, 100),
      s: length('Soil bag (L)', 40),
      c: length('Compost bag (L)', 25),
    },
    ({ w, l, d, share, s, c }) => {
      const v = (+w * +l * +d) / 1000,
        t = (v * +share) / 100;
      return (
        fmt(v) +
        ' L total\nSoil   ' +
        fmt(v - t) +
        ' L (' +
        Math.ceil((v - t) / +s) +
        ' bags)\nCompost   ' +
        fmt(t) +
        ' L (' +
        Math.ceil(t / +c) +
        ' bags)'
      );
    },
  ),
  define(
    'math',
    'wall-gallery-spacing',
    'Gallery Wall Spacing',
    'frames pictures hanging layout',
    'Position a row of mixed-width picture frames with equal gaps.',
    'Enter frame widths in hanging order. Marks are horizontal centres measured from the left wall edge.',
    {
      width: length('Wall width (in)', 96),
      list: line('Frame widths (in), comma separated', '12, 18, 24, 12'),
    },
    ({ width, list }) => {
      const sizes = list.split(',').map((s) => quantity(s.trim()));
      let left = (+width - sum(sizes)) / (sizes.length + 1);
      check(left >= 0, 'Frames are wider than this wall.');
      const gap = left;
      return (
        'Equal gap   ' +
        inches(gap) +
        '\n' +
        sizes
          .map((s, i) => {
            const center = left + s / 2;
            left += s + gap;
            return 'Frame ' + (i + 1) + ' centre   ' + inches(center);
          })
          .join('\n')
      );
    },
  ),
  define(
    'math',
    'cut-list-optimizer',
    'Board Cut List',
    'woodwork lumber stock offcuts',
    'Group required cuts onto stock lengths and estimate leftover material.',
    'Use millimetres. Enter length, quantity per line. A longest-first fit allows one saw kerf between pieces. This is a layout estimate, without end trimming.',
    {
      stock: length('Stock length (mm)', 2400),
      kerf: num('Kerf (mm)', 3, 0, 100),
      list: area('Cuts and counts', '900, 3\n500, 2\n300, 4'),
    },
    ({ stock, kerf, list }) => {
      const cuts: number[] = [];
      for (const [s, n] of pairs(list)) {
        check(
          Number.isInteger(n) && n + cuts.length <= 1000,
          'Limit the list to 1,000 whole pieces.',
        );
        const size = quantity(s);
        check(size <= +stock, 'A cut exceeds the stock length.');
        cuts.push(...Array(n).fill(size));
      }
      const boards: { left: number; items: number[] }[] = [];
      for (const cut of cuts.sort((a, b) => b - a)) {
        const board = boards.find((b) => b.left >= cut + +kerf);
        if (board) {
          board.left -= cut + +kerf;
          board.items.push(cut);
        } else boards.push({ left: +stock - cut, items: [cut] });
      }
      return (
        boards.length +
        ' boards\n' +
        boards
          .map(
            (b, i) =>
              '#' + (i + 1) + '   ' + b.items.join(' + ') + '   / ' + fmt(b.left) + ' mm left',
          )
          .join('\n')
      );
    },
  ),
  define(
    'math',
    'appliance-energy-cost',
    'Appliance Energy Cost',
    'electricity watts bills household',
    'Rank appliances by monthly energy use and estimate total running cost.',
    'Use name, watts, hours per day. Use average draw for cycling appliances. Assumes 30 days and a flat rate in your currency.',
    {
      rate,
      list: area('Appliance schedule', 'Fan, 60, 8\nKettle, 1500, 0.2\nLaptop, 45, 6'),
    },
    ({ rate, list }) => {
      const data = pairs(list)
        .map(([key, h]) => {
          const [name, w] = key.split(',');
          check(
            name && w && h <= 24 && key.split(',').length === 2,
            'Enter a name, watts and up to 24 hours.',
          );
          return { name, k: (quantity(w.trim()) * h * 30) / 1000 };
        })
        .sort((a, b) => b.k - a.k);
      return (
        'Monthly cost   ' +
        money(sum(data.map((x) => x.k)) * +rate) +
        '\n' +
        data.map((x) => x.name + '   ' + fmt(x.k) + ' kWh   ' + money(x.k * +rate)).join('\n')
      );
    },
  ),
  define(
    'math',
    'ev-charge-plan',
    'EV Charging Estimate',
    'vehicle travel battery electricity',
    'Estimate time, wall energy and cost between two battery levels.',
    'Use average delivered power across the session. Actual charging can taper. Price excludes connection fees.',
    {
      capacity: length('Usable capacity (kWh)', 75),
      start: num('Current (%)', 20, 0, 100),
      end: num('Target (%)', 80, 1, 100),
      power: length('Wall power (kW)', 7.2),
      eff: num('Efficiency (%)', 90, 1, 100),
      rate,
    },
    ({ capacity, start, end, power, eff, rate }) => {
      check(+end > +start, 'Raise the target above the current charge.');
      const k = (+capacity * (+end - +start)) / +eff;
      return fmt(k / +power) + ' hours\nFrom wall   ' + fmt(k) + ' kWh\nCost   ' + money(k * +rate);
    },
  ),
  define(
    'math',
    'water-tank-balance',
    'Rainwater Tank Planner',
    'garden rain harvest storage',
    'Model daily roof runoff, tank overflow and unmet garden demand.',
    'Each line is a day of rainfall in mm. Collection happens before the daily draw. Use zero for dry days.',
    {
      area: length('Roof area (m²)', 50),
      eff: num('Collected (%)', 80, 0, 100),
      cap: length('Tank size (L)', 200),
      initial: num('Initial litres', 40),
      draw: num('Daily use (L)', 35),
      rain: area('Rainfall (mm)', '0\n8\n1\n0\n0'),
    },
    ({ area, eff, cap, initial, draw, rain }) => {
      let level = +initial,
        spill = 0,
        short = 0;
      check(level <= +cap, 'Initial volume exceeds capacity.');
      const log = rows(rain).map((x, i) => {
        level += (quantity(x, true) * +area * +eff) / 100;
        spill += Math.max(0, level - +cap);
        level = Math.min(level, +cap) - +draw;
        short += Math.max(0, -level);
        level = Math.max(0, level);
        return 'Day ' + (i + 1) + '   ' + fmt(level) + ' L left';
      });
      return 'Overflow   ' + fmt(spill) + ' L\nUnmet   ' + fmt(short) + ' L\n' + log.join('\n');
    },
  ),
];
