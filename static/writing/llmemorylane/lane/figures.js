// Illustration library. Each drawing is a self-contained 800 × 600 printing plate.
// Use local image files for the original photographs and keep the credits in events.js.
const figures = (() => {
  const ink = 'var(--ink)',
    red = 'var(--red)',
    paper = 'var(--paper)';
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const group = (transform, content) => `<g transform="${transform}">${content}</g>`;
  const path = (d, stroke = ink, width = 1.4, extra = '') =>
    `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
  const box = (x, y, w, h, fill = paper, extra = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
  const circle = (x, y, r, fill = ink, extra = '') =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
  const words = (x, y, t, size = 25, fill = ink, style = 'mono', anchor = 'middle') =>
    `<text x="${x}" y="${y}" class="${style}" font-size="${size}" text-anchor="${anchor}" fill="${fill}">${t}</text>`;
  const line = (colour = ink, w = 1.5) => `stroke="${colour}" stroke-width="${w}"`;
  const dash = 'stroke-dasharray="4 6"';
  const cross = (x, y, r = 8, colour = ink) => path(`M${x - r} ${y}h${2 * r}m-${r} -${r}v${2 * r}`, colour);
  const corners = (x, y, w, h) => cross(x, y) + cross(x + w, y) + cross(x, y + h) + cross(x + w, y + h);
  const hole = (x, y, r = 10) => circle(x, y, r, paper, line(ink, 2.2));
  const caption = (x, y, t) => words(x, y, t, 22, ink, 'mono', 'start');
  const picture = (event, x, y, w, h, extra = '', colour = false) =>
    `<image href="${event.photo.file}" x="${x}" y="${y}" width="${w}" height="${h}"
      preserveAspectRatio="xMidYMid slice" ${colour ? '' : 'class="mono-photo"'} ${extra}/>`;
  const crop = (name, mask, content) =>
    `<clipPath id="${name}">${mask}</clipPath><g clip-path="url(#${name})">${content}</g>`;
  function texture(name, size, radius, colour = ink) {
    return `<pattern id="${name}" patternUnits="userSpaceOnUse" width="${size}" height="${size}">
      ${circle(size / 2, size / 2, radius, colour)}</pattern>`;
  }
  const dots = (x, y, w, h, fill = 'dots') => box(x, y, w, h, 'url(#' + fill + ')');
  const grid = (x, y, cols, rows, pitch) => {
    const d =
      repeat(cols + 1, (i) => `M${x + i * pitch} ${y}v${rows * pitch}`) +
      repeat(rows + 1, (i) => `M${x} ${y + i * pitch}h${cols * pitch}`);
    return path(d, ink, 1, 'opacity=".27"');
  };
  // Seeded for stable detail on resize, with no random changes between visits.
  function random(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }

  function neuron() {
    return (
      dots(118, 416, 237, 154) +
      circle(449, 276, 211, red) +
      path('M342 33V570M57 305H713', ink, 1, 'stroke-dasharray="3 6" opacity=".42"') +
      corners(51, 74, 650, 459) +
      circle(342, 305, 89, 'none', line() + ' ' + dash + ' opacity=".7"') +
      path('M745 370V336H757V370H783', ink, 2) +
      words(728, 339, '1', 24, ink, 'italic') +
      words(757, 399, '0', 24, ink, 'italic')
    );
  }

  function turing(e) {
    // The punched tape encodes TURING in ASCII, high bit first.
    const tape = `TURING TURING TURING TURING`;
    const holes = repeat(tape.length, (j) =>
      repeat(7, (i) =>
        tape.charCodeAt(j) & (1 << (6 - i)) ? circle(10 + j * 23, 13 + i * 14, 4.6, paper) : ''
      )
    );
    return (
      corners(75, 60, 647, 482) +
      circle(364, 272, 233, red) +
      dots(459, 158, 257, 349) +
      group('translate(48 354) rotate(-17)', box(0, 0, 614, 108, ink) + holes) +
      group(
        'translate(182 28) scale(.49)',
        crop(
          'turing-portrait',
          '<path d="M0 823C61 726 165 689 337 608C274 575 282 526 267 446L259 349L248 265C240 189 291 100 388 58Q478 12 580 57Q681 102 685 207L677 315C731 345 668 466 617 468L614 516L678 594L800 625V1067H0Z"/>',
          picture(e, 0, 0, 800, 1067)
        )
      ) +
      group(
        'rotate(-8 223 483)',
        box(106, 446, 287, 79, paper, line()) + words(249, 497, 'Can machines think?', 35, ink, 'italic')
      )
    );
  }

  function perceptron(e) {
    const holes = repeat(11, (i) =>
      repeat(10, (j) =>
        i === 0 || i === 10 || (i + 2 * j) % 7 === 0 ? box(554 + i * 15, 59 + j * 21, 6, 13, paper) : ''
      )
    );
    return (
      dots(39, 294, 380, 256) +
      group('rotate(7 634 168)', box(530, 39, 202, 246, red) + holes) +
      picture(e, 104, 90, 572, 448) +
      circle(190, 328, 70, 'none', line(red, 4)) +
      path('M141 380L74 447H41', red, 3) +
      circle(41, 447, 6, red) +
      cross(71, 68) +
      cross(707, 541)
    );
  }

  function checkers() {
    let board = box(-12, -12, 488, 488, paper, line(ink, 2));
    board += repeat(64, (i) => {
      const x = i % 8,
        y = Math.floor(i / 8);
      return box(58 * x, 58 * y, 58, 58, (x + y) % 2 === 1 ? '#c0bfb5' : paper);
    });
    board += box(0, 0, 464, 464, 'none', line());
    const piece = (x, y, colour) => {
      const cx = x * 58 + 29,
        cy = y * 58 + 29;
      return (
        circle(cx, cy + 3, 23, ink) +
        circle(cx, cy, 23, colour, line(ink, 1.8)) +
        circle(cx, cy, 17, 'none', line(colour === ink ? paper : ink, 1.2))
      );
    };
    for (const i of [1, 3, 7, 10, 12, 17, 23, 28]) board += piece(i % 8, Math.floor(i / 8), ink);
    for (const i of [33, 42, 46, 49, 51, 53, 55, 60, 62]) board += piece(i % 8, Math.floor(i / 8), paper);
    board +=
      piece(3, 4, red) +
      circle(319, 145, 25, 'none', line(red, 3) + ' ' + dash) +
      path('M210 230Q220 142 302 143M283 132l19 11-18 13', red, 5);
    return (
      circle(549, 240, 211, red) +
      dots(57, 268, 240, 283) +
      group('translate(130 101) rotate(-8 232 232) skewX(7) scale(1 .9)', board) +
      cross(60, 82) +
      cross(718, 518)
    );
  }

  const points = [
    [180, 125],
    [123, 195],
    [266, 219],
    [444, 147],
    [577, 184],
    [644, 111],
    [667, 298],
    [560, 330],
    [443, 460],
    [568, 496],
    [669, 436],
    [364, 377],
    [241, 463],
    [142, 391],
    [278, 323],
    [340, 119],
    [130, 290],
    [363, 249],
    [534, 92],
  ];
  const left = new Set([0, 1, 2, 11, 12, 13, 14, 15, 16, 17]);

  function nearest(x, y) {
    const distance = ([a, b]) => (x - a) ** 2 + (y - b) ** 2;
    const i = points.reduce((best, p, j) => (distance(p) < distance(points[best]) ? j : best), 0);
    return { index: i, point: points[i], label: left.has(i) ? 'circle' : 'cross' };
  }

  function neighbour() {
    // Clip one Voronoi cell against all perpendicular bisectors.
    const cell = ([a, b]) => {
      let poly = [
        [74, 57],
        [720, 57],
        [720, 529],
        [74, 529],
      ];
      for (const [x, y] of points) {
        const side = ([u, v]) => (u - (a + x) / 2) * (x - a) + (v - (b + y) / 2) * (y - b);
        const result = [];
        poly.forEach((start, i) => {
          const end = poly[(i + 1) % poly.length],
            p = side(start),
            q = side(end);
          if (p <= 0) result.push(start);
          if (p > 0 !== q > 0) result.push(start.map((n, j) => n + ((end[j] - n) * p) / (p - q)));
        });
        poly = result;
      }
      return poly.map((pair) => pair.map((n) => n.toFixed(1)).join(',')).join(' ');
    };
    return (
      points
        .map(
          (point, i) => `<polygon points="${cell(point)}" stroke="#aeaba1" stroke-width="1.3"
      fill="${left.has(i) ? 'url(#dots)' : 'none'}" class="${i === 17 ? 'match' : ''}"/>`
        )
        .join('') +
      points
        .map(([x, y], i) =>
          left.has(i)
            ? circle(x, y, 10, ink)
            : group(`rotate(45 ${x} ${y})`, path(`M${x - 11} ${y}h22m-11 -11v22`, ink, 4))
        )
        .join('') +
      path('M363 249L417 305', ink, 2, dash + ' class="distance"') +
      '<g class="query" transform="translate(417 305)">' +
      hole(0, 0, 17) +
      words(0, 9, '?', 24) +
      '</g>' +
      '<g class="callout">' +
      path('M434 305H503L540 263', ink, 1.6) +
      box(477, 219, 138, 43, paper) +
      words(546, 250, 'new point', 32, ink, 'italic') +
      '</g>'
    );
  }

  function speech() {
    const rng = random(54);
    const amplitude = (x) =>
      [0.13, 0.48, 0.61, 0.82].reduce(
        (total, mid, i) =>
          total + [1, 0.48, 0.92, 0.52][i] * Math.exp(-((x - mid) ** 2) * [93, 340, 180, 130][i]),
        0
      );
    const wave = repeat(300, (i) => {
      const a = (8 + amplitude(i / 300) * 122) * (0.2 + rng() * 0.94);
      return `M${(70 + i * 2.2).toFixed(1)} ${(298 - a).toFixed(1)}v${(a * 2).toFixed(1)}`;
    });
    return (
      circle(518, 300, 215, red) +
      grid(80, 130, 16, 9, 40) +
      path('M46 298H760', ink, 1) +
      path(wave, ink, 1.7) +
      path('M71 158V144H305V158M325 158V144H728V158M71 449V462H218V449M237 449V462H728V449', ink, 1.8) +
      words(188, 123, 'ice', 65, ink, 'italic') +
      words(526, 123, 'cream', 65, ink, 'italic') +
      words(144, 532, 'I', 65, ink, 'italic') +
      words(485, 532, 'scream', 65, ink, 'italic')
    );
  }

  function backprop() {
    const layers = [3, 5, 6, 4, 2].map((n, i) =>
      Array.from({ length: n }, (_, j) => [97 + i * 151, 300 + (j - (n - 1) / 2) * 82])
    );
    let links = '',
      units = '';
    for (const [i, layer] of layers.entries()) {
      for (const [x, y] of layer) {
        if (i > 0) for (const [a, b] of layers[i - 1]) links += `M${a} ${b}L${x} ${y}`;
        units += hole(x, y, 19) + circle(x, y, 5);
      }
    }
    const active = [layers[4][0], layers[3][2], layers[2][1], layers[1][2], layers[0][0]];
    const trace = active
      .map(([x, y], i) => {
        const [a, b] = active[i + 1] || [];
        const angle = (Math.atan2(b - y, a - x) * 180) / Math.PI;
        return (
          circle(x, y, 20, red, line(ink, 2)) +
          (i === 4
            ? ''
            : group(
                `translate(${(x + a) / 2} ${(y + b) / 2}) rotate(${angle})`,
                '<path d="M-7 -11L13 0-7 11Z" fill="var(--red)"/>'
              ))
        );
      })
      .join('');
    return (
      dots(247, 52, 310, 480) +
      path(links, ink, 1.35, 'opacity=".55"') +
      path('M' + active.join('L'), red, 5) +
      units +
      trace +
      words(688, 192, 'error', 38, red, 'italic') +
      cross(79, 72) +
      cross(717, 530)
    );
  }

  // Hand-lettered samples, drawn for this exhibition rather than lifted from a dataset.
  const strokes = [
    'M22 10Q7 20 6 51T20 86Q39 88 50 52T39 8Q29 2 22 10',
    'M9 25L37 6L25 84M4 83H48',
    'M5 24C18 -6 57 4 46 30Q41 46 4 79L50 79',
    'M7 20Q50 -6 44 21Q42 36 20 42C61 27 50 91 8 83',
    'M34 6L3 55H51M41 25L36 85',
    'M50 8L16 9L8 43C64 19 51 96 3 79',
    'M46 4C21 20 0 47 7 72S56 82 45 53Q35 31 9 57',
    'M6 14L52 9Q24 56 17 85M16 45L46 41',
    'M30 44C73 9 32 -4 14 14C-3 35 52 47 46 70C39 98 -6 82 8 60Q18 44 30 44',
    'M45 33C33 63 -9 46 11 19C21 -1 54 -2 44 42L29 85',
  ];
  function digits(str, x, y, size, colour = ink) {
    const n = size / 90;
    return group(
      `translate(${x} ${y}) scale(${n})`,
      Array.from(str, (d, i) =>
        group(
          `translate(${74 * i} 0) rotate(${((i * 17) % 13) - 7} 25 40)`,
          path(strokes[d], colour, 7, 'stroke-linecap="round" stroke-linejoin="round"')
        )
      ).join('')
    );
  }

  function mail() {
    const envelope =
      box(0, 0, 534, 295, paper, line(ink, 2)) +
      box(416, 23, 87, 79, ink) +
      box(422, 29, 75, 67, paper) +
      box(429, 36, 61, 53, red) +
      repeat(5, (i) => path(`M340 ${52 + i * 10}q18 -11 36 0t36 0t36 0t36 0`)) +
      repeat(3, (i) => box(34, 28 + i * 14, 86 + 18 * (i % 2), 3, ink)) +
      words(223, 153, 'Buffalo, NY', 40, ink, 'italic') +
      digits('14202', 220, 193, 51) +
      circle(271, 213, 37, 'none', line(red, 3));
    const stamp = group(
      'translate(170 164) rotate(-12)',
      circle(0, 0, 64, paper, line(ink, 3)) +
        circle(0, 0, 56, 'none', line()) +
        path('M-54 -9H54M-54 14H54') +
        words(0, -22, 'N.Y.', 21) +
        words(0, 9, '1989', 20) +
        words(0, 39, 'DEC', 19)
    );
    const pixels = [
      '0000000000000000',
      '0000000048000000',
      '0000000399200000',
      '0000002885000000',
      '0000029850183000',
      '0000298400392000',
      '0001884000581000',
      '0006870000770000',
      '0049999999999400',
      '0002333442990000',
      '0000000004920000',
      '0000000006810000',
      '0000000018600000',
      '0000000029500000',
      '0000000004200000',
      '0000000000000000',
    ]
      .map((row, y) =>
        Array.from(row, (n, x) =>
          n === '0' ? '' : box(x * 17, y * 17, 17, 17, ink, `opacity="${n / 9}"`)
        ).join('')
      )
      .join('');
    return (
      dots(114, 61, 233, 495) +
      circle(547, 303, 216, red) +
      group('rotate(-10 290 356) translate(61 194)', envelope) +
      stamp +
      path('M373 353L508 78M365 394L684 355', ink, 1.5, dash) +
      group('translate(429 74)', box(-10, -10, 292, 292, paper, line()) + pixels + grid(0, 0, 16, 16, 17)) +
      words(575, 57, '16 × 16', 21) +
      cross(61, 528)
    );
  }

  function svm() {
    const rng = random(348);
    const cloud = (side) =>
      repeat(40, (i) => {
        const u = (i < 3 ? 51 : 77 + rng() * 171) * side,
          v = i < 3 ? [-134, 28, 124][i] + side * 20 : rng() * 376 - 188;
        const x = 400 + u * 0.86 - v * 0.51,
          y = 297 + v * 0.86 + u * 0.51;
        return (
          (side < 0 ? circle(x, y, 9.5, ink) : box(x - 9, y - 9, 18, 18, red)) +
          (i < 3 ? circle(x, y, 16, 'none', line(ink, 1.5)) : '')
        );
      });
    return (
      corners(61, 72, 678, 448) +
      group(
        'translate(400 297) rotate(30.67)',
        dots(-51, -292, 102, 584) +
          path('M0 -309V309', ink, 2.6) +
          path('M-51 -291V291M51 -291V291', ink, 1.5, dash) +
          path('M-45 -64H45M-32 -73L-45 -64L-32 -55M32 -73L45 -64L32 -55', ink, 2.6)
      ) +
      cloud(-1) +
      cloud(1) +
      box(346, 409, 18, 18, red) +
      circle(355, 418, 18, 'none', line(ink, 1.7))
    );
  }

  function memory() {
    const spool = repeat(18, (i) => circle(400, 307, 69 + i * 9, 'none', line(ink, i % 5 === 0 ? 2 : 1.2)));
    const pin = (x, text) =>
      box(x - 40, 267, 80, 80, paper, line(ink, 2.5)) +
      path(`M${x - 40} 307h19l35 -24M${x + 20} 307h20`, ink, 3) +
      hole(x - 20, 307, 5) +
      hole(x + 20, 307, 5) +
      words(x, 390, text, 25);
    return (
      corners(61, 60, 673, 478) +
      dots(118, 92, 190, 394) +
      circle(444, 263, 202, red) +
      spool +
      path('M35 307H764', ink, 2) +
      circle(400, 307, 72, ink) +
      circle(400, 307, 54, paper) +
      words(400, 335, '1', 100, ink, 'serif') +
      pin(142, 'IN') +
      pin(654, 'OUT') +
      group(
        'rotate(-38 400 307)',
        path('M400 117A190 190 0 0 1 590 307', ink, 5) +
          '<path d="M578 300L590 327L602 300Z" fill="currentColor"/>'
      )
    );
  }

  function books() {
    function volume(x, y, tilt, bg, fg, title, author, style) {
      const cover =
        box(0, 0, 185, 250, bg, line(ink, 2.5)) +
        path('M13 0V250', fg, 1.2) +
        box(28, 16, 140, 215, 'none', line(fg, 1.2)) +
        words(99, 56, title, 24, fg, 'serif') +
        words(99, 213, author, 15, fg, 'mono');
      return group(
        `translate(${x} ${y}) rotate(${tilt} 95 125)`,
        box(-6, 7, 181, 246, paper, line(ink, 2)) +
          box(-3, 4, 181, 246, paper, line(ink, 1.5)) +
          cover +
          group('translate(99 126)', style(fg))
      );
    }
    return (
      dots(246, 84, 313, 458) +
      path('M170 270C192 -34 611 -16 634 253M170 270Q264 6 400 155Q482 222 634 253', ink, 2.3) +
      path('M170 270Q336 770 634 253', ink, 2.3, dash) +
      circle(228, 127, 9, red) +
      circle(542, 98, 9, red) +
      circle(492, 482, 9, ink) +
      volume(62, 207, -13, paper, ink, 'Moby-Dick', 'MELVILLE', (colour) =>
        repeat(7, (i) => path(`M-57 ${i * 11 - 30}q14 -11 28 0t28 0t28 0t28 0`, colour, 2))
      ) +
      volume(
        304,
        125,
        4,
        red,
        ink,
        'Lord Jim',
        'CONRAD',
        (colour) =>
          circle(0, 0, 50, 'none', line(colour)) +
          repeat(7, (i) => path(`M-47 ${20 + i * 4}h94`, colour, 2)) +
          circle(0, -4, 21, colour)
      ) +
      volume(533, 221, 12, ink, paper, 'Kidnapped', 'STEVENSON', (colour) =>
        repeat(8, (i) => group(`rotate(${i * 45})`, path('M0 -54L-9 0L0 54L9 0Z', colour, 1.2)))
      )
    );
  }

  function stanley(e) {
    const edge =
      'M149 391Q149 340 208 333L345 312L388 289L417 275L462 253L531 222L543 222V207H559V196L554 169L575 159L582 184L608 184L611 215L696 230V205H720V229L747 229V179H764V231L844 239L868 263L891 242L939 348L943 406Q963 459 920 490L872 506Q870 582 783 581Q698 578 697 505L326 483Q311 540 249 534Q200 527 195 455Q153 439 149 391Z';
    const contour = repeat(14, (i) =>
      path(
        `M10 ${245 + i * 17}C221 ${89 + i * 9} 356 ${359 + i * 23} 739 ${252 + i * 15}`,
        ink,
        0.9,
        'opacity=".66"'
      )
    );
    return (
      circle(480, 260, 217, red) +
      contour +
      group(
        'translate(-54 44) scale(.84)',
        crop('stanley', `<path d="${edge}"/>`, picture(e, 0, 0, 960, 626))
      ) +
      path('M420 212L350 103H189', ink, 1.7) +
      circle(420, 212, 5, ink) +
      caption(189, 91, 'SENSORS') +
      cross(62, 64) +
      cross(738, 522)
    );
  }

  function imageNet(e) {
    const edge =
      'M0 953L15 846L68 705L109 663L157 658L171 584Q184 463 254 455L340 423Q306 333 349 291Q342 161 387 108Q490 -36 603 41Q656 85 663 235L672 335L650 407Q650 432 722 462Q787 490 790 625L793 690L841 902L833 948L717 958L711 1053H268L256 961Z';
    const gridTiles = repeat(6, (i) =>
      repeat(5, (j) => {
        const x = 94 + 77 * i,
          y = 89 + 86 * j;
        const unit = [
          box(x + 8, y + 8, 48, 48, ink),
          circle(x + 32, y + 32, 26, ink),
          circle(x + 32, y + 32, 21, 'none', line(ink, 7)),
          path(`M${x + 5} ${y + 47}l21 -21l12 13l13 -12l11 20`, ink, 4),
        ];
        return box(x, y, 65, 65, paper, line()) + unit[(i * i + j) % 4];
      })
    );
    return (
      gridTiles +
      circle(534, 237, 206, red) +
      group('translate(286 58) scale(.48)', crop('li', `<path d="${edge}"/>`, picture(e, 0, 0, 909, 1053))) +
      box(170, 260, 67, 67, 'none', line(red, 5)) +
      cross(726, 536)
    );
  }

  function alexNet(e) {
    const gpu =
      'M99 70L143 70L171 51L656 58L725 100L907 68L920 60L1169 65L1228 85L1251 468L717 463L717 488L682 488L680 512L353 510L353 472L242 469L240 492L179 492L171 569L149 572L149 550L129 583L108 584L106 484L137 91Z';
    const card = crop('gtx', `<path d="${gpu}"/>`, picture(e, 0, 0, 1280, 607));
    return (
      dots(81, 62, 661, 471) +
      circle(423, 303, 239, red) +
      group('translate(102 144) rotate(-13) scale(.48)', card) +
      group(
        'translate(7 320) rotate(-8) scale(.48)',
        `<g clip-path="url(#gtx)">${picture(e, 0, 0, 1280, 607)}</g>`
      ) +
      cross(60, 64) +
      cross(736, 534)
    );
  }

  function gans() {
    const sheet = (x, y, tilt, colour, numbers) =>
      group(
        `translate(${x} ${y}) rotate(${tilt} 130 130)`,
        box(0, 0, 260, 260, colour, line(ink, 2)) +
          grid(10, 10, 3, 3, 80) +
          repeat(9, (i) =>
            digits(String(numbers[i]), 28 + (i % 3) * 80, 21 + Math.floor(i / 3) * 80, 54, ink)
          )
      );
    return (
      dots(105, 79, 581, 439) +
      path('M188 134C225 14 553 -15 620 124M619 93L620 124L589 113', ink, 3) +
      path('M624 451C547 610 249 580 186 470M218 481L186 470L185 505', ink, 3) +
      sheet(86, 169, -8, red, '027159486') +
      sheet(445, 167, 7, paper, '592087134') +
      group(
        'translate(405 302) rotate(-27)',
        circle(0, 0, 73, paper, line(ink, 7)) + digits('5', -26, -46, 94) + path('M0 74V179', ink, 15)
      ) +
      box(257, 508, 300, 56, paper) +
      words(407, 544, 'feedback', 41, ink, 'italic')
    );
  }

  // British Go Association match record. The first 37 moves have no captures.
  const moves =
    'pd dp cd qp op oq nq pq cn fq mp qn ic dj po qo cp cq bq co bp bo do bn dq ep dr cm jp cg ed qf qe pf nd pi oj'.split(
      ' '
    );
  function goBoard(n = 37) {
    const stones = moves
      .slice(0, n)
      .map(([a, b], i) => {
        const x = (a.charCodeAt(0) - 97) * 24,
          y = (b.charCodeAt(0) - 97) * 24;
        return (
          circle(x, y, 11, i % 2 ? paper : ink, line(ink, 1.5)) +
          (i === n - 1 ? circle(x, y, 5, red) + circle(x, y, 18, 'none', line(red, 3)) : '')
        );
      })
      .join('');
    return (
      box(-23, -23, 478, 478, paper, line(ink, 2)) +
      path(
        repeat(19, (i) => `M${i * 24} 0V432M0 ${i * 24}H432`),
        ink,
        1.2
      ) +
      repeat(9, (i) => circle(72 + (i % 3) * 144, 72 + Math.floor(i / 3) * 144, 3.2)) +
      stones
    );
  }
  function moveName(n) {
    if (!n) return 'Opening position';
    const [x, y] = moves[n - 1];
    const point = 'ABCDEFGHJKLMNOPQRST'[x.charCodeAt(0) - 97] + (116 - y.charCodeAt(0));
    return (n % 2 ? 'AlphaGo' : 'Lee Sedol') + ' · ' + point;
  }
  function alphaGo(e) {
    const cutout =
      'M26 620L45 567Q66 547 96 541L181 479L210 453L198 421Q167 393 149 367Q116 348 105 281Q68 148 163 109Q251 60 335 135Q400 186 378 328L352 386L357 417L435 463L521 481Q627 509 663 659H0Z';
    return (
      circle(548, 246, 211, red) +
      dots(400, 83, 343, 438) +
      group(
        'translate(453 12) scale(.50)',
        crop('lee', `<path d="${cutout}"/>`, picture(e, 0, 0, 880, 962))
      ) +
      group('translate(54 98)', goBoard()) +
      path('M408 314L462 352L540 455H580', ink, 2.3) +
      words(601, 485, '37', 84, ink, 'serif', 'start') +
      cross(738, 531)
    );
  }

  function attention() {
    const tokens = ['The', 'river', 'rose', 'over', 'the', 'bank.'];
    const x = [77, 201, 328, 448, 553, 687];
    let arcs = '';
    for (let i = 0; i < 5; i++) {
      const r = (x[5] - x[i]) / 2;
      arcs += path(`M${x[i]} 275a${r} ${r * 0.78} 0 0 1 ${r * 2} 0`, i === 1 ? red : ink, i === 1 ? 10 : 2.2);
    }
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 6; j++) {
        const r = (x[j] - x[i]) / 2;
        arcs += path(`M${x[i]} 350a${r} ${r * 0.61} 0 0 0 ${r * 2} 0`, ink, 1.1, 'opacity=".53"');
      }
    }
    return (
      dots(116, 89, 240, 155) +
      dots(516, 372, 187, 137) +
      arcs +
      box(140, 282, 122, 58, red) +
      box(617, 282, 140, 58, ink) +
      tokens
        .map(
          (t, i) =>
            words(x[i], 331, t, 52, i === 5 ? paper : ink, 'serif') +
            circle(x[i], 275, 5, i === 1 ? red : ink) +
            circle(x[i], 350, 5)
        )
        .join('') +
      cross(60, 63) +
      cross(746, 536)
    );
  }

  function genderShades() {
    const values = [34.7, 12, 7.1, 0.3];
    const groups = [
      'Darker-skinned women',
      'Darker-skinned men',
      'Lighter-skinned women',
      'Lighter-skinned men',
    ];
    const rows = values
      .map((v, i) => {
        const y = i * 113 + 132;
        return (
          words(78, y - 16, groups[i], 33, ink, 'sans', 'start') +
          words(720, y - 16, v.toFixed(1) + '%', 31, ink, 'mono', 'end') +
          box(78, y, 642, 35, 'url(#dots)') +
          box(78, y, (v / 40) * 642, 35, i === 0 ? red : ink)
        );
      })
      .join('');
    return (
      path('M78 64h642M78 533h642', ink, 2) +
      rows +
      repeat(5, (i) => path('M' + (78 + i * 160.5) + ' 533v8') + words(78 + i * 160.5, 571, i * 10 + '%', 23))
    );
  }

  function fewShot() {
    const pairs = [
      ['sea', 'mer'],
      ['river', 'rivière'],
      ['island', 'île'],
      ['moon', 'lune'],
    ];
    return (
      dots(28, 125, 709, 337) +
      circle(526, 258, 228, red) +
      group(
        'rotate(-5 396 315)',
        box(127, 91, 540, 441, paper, line(ink, 2)) +
          repeat(14, (j) => hole(148, 112 + j * 30, 5) + hole(644, 112 + j * 30, 5)) +
          words(201, 153, 'EN', 23, ink, 'mono', 'start') +
          words(453, 153, 'FR', 23, ink, 'mono', 'start') +
          path('M178 172H613M177 418H613', ink, 1.8, dash) +
          pairs
            .map(([a, b], i) =>
              group(
                `translate(0 ${234 + i * 84})`,
                words(199, 0, a, 52, ink, 'serif', 'start') +
                  path('M362 -18h47m-13 -10l13 10-13 10', ink, 2) +
                  (i === 3 ? box(439, -48, 143, 62, red) : '') +
                  words(453, 0, b, 52, ink, 'italic', 'start')
              )
            )
            .join('')
      ) +
      cross(66, 68) +
      cross(744, 521)
    );
  }

  function folding(e) {
    return (
      grid(152, 67, 13, 12, 39) +
      corners(59, 61, 684, 477) +
      circle(400, 304, 228, 'none', line(ink, 1.4) + ' ' + dash) +
      picture(e, 18, 91, 764, 430, '', true)
    );
  }

  function diffusion(e) {
    const rng = random(45);
    const noise = (x, w, density) =>
      repeat(4, (k) => {
        let path = '';
        for (let i = x; i < x + w; i += 6)
          for (let j = 75; j < 525; j += 6) {
            if (rng() < density / 4) path += `M${i} ${j}h6v6h-6Z`;
          }
        return `<path d="${path}" fill="${[ink, paper, '#a5a19c', red][k]}"/>`;
      });
    return (
      circle(566, 259, 203, red) +
      picture(e, 232, 75, 450, 450, '', true) +
      box(94, 75, 138, 450, ink) +
      noise(94, 138, 1) +
      noise(232, 78, 0.64) +
      noise(310, 60, 0.24) +
      noise(370, 48, 0.07) +
      path('M93 549H684M669 539l15 10-15 10', ink, 2) +
      cross(65, 50) +
      cross(725, 547)
    );
  }

  function chat() {
    const bubble = (x, y, w, h, txt, reply = false) =>
      group(
        `translate(${x} ${y})`,
        `<path d="M0 0h${w}v${h}${reply ? 'h-30l-32 26v-26' : 'h-' + (w - 75) + 'v26l-32 -26'}H0Z"
        fill="${reply ? ink : paper}" stroke="${ink}" stroke-width="2.5"/>` +
          txt.map((t, i) => words(28, 53 + 47 * i, t, 40, reply ? paper : ink, 'serif', 'start')).join('')
      );
    return (
      circle(447, 286, 219, red) +
      dots(33, 88, 400, 329) +
      bubble(71, 74, 433, 82, ['What is a light-year?']) +
      bubble(173, 192, 570, 130, ['The distance light travels', 'in a vacuum in one year.'], true) +
      bubble(71, 357, 317, 80, ['In kilometres?']) +
      bubble(357, 466, 385, 84, ['About 9.46 trillion.'], true)
    );
  }

  function nobel(e) {
    // Keep the two laureates and their desks together. The uncropped press
    // photograph is in the reader.
    const outline =
      'M157 780Q174 751 177 709L173 542Q175 510 207 501L314 462L332 463L328 423' +
      'Q290 414 303 382L308 386Q311 302 375 287Q453 284 461 376L471 376L464 427' +
      'L451 450L533 479Q555 485 566 539L628 647L650 644L664 517Q666 491 694 475' +
      'L789 429L800 412L777 357L771 286Q767 221 868 225Q936 230 920 319Q955 330 886 395' +
      'L904 440L1009 479Q1045 500 1062 581L1092 713L1092 804H156Z';
    return (
      dots(115, 87, 586, 410) +
      circle(477, 267, 220, red) +
      group(
        'translate(-30 -34) scale(.685)',
        crop('stockholm', `<path d="${outline}"/>`, picture(e, 0, 0, 1280, 853))
      ) +
      group(
        'rotate(-7 145 460)',
        circle(159, 450, 96, paper, line(ink, 2)) +
          repeat(80, (i) =>
            group('rotate(' + i * 4.5 + ' 159 450)', path('M159 359v' + (i % 5 ? 7 : 13), ink, 1.3))
          ) +
          circle(159, 450, 73, red) +
          words(159, 449, 'Nobel', 48, ink, 'italic') +
          words(159, 486, '2024', 27)
      ) +
      cross(74, 84) +
      cross(724, 494)
    );
  }


  function deepSeek() {
    // Aider's January test, using the two single-model rows of the cost table.
    const edge = 'M120 67' + 'l10 -8 10 8'.repeat(28) + 'V527' + 'l-10 8 -10 -8'.repeat(28) + 'Z';
    const row = (y, model, rate, bill) =>
      words(163, y, model, 43, ink, 'mono', 'start') +
      words(427, y, rate, 43, ink, 'mono', 'end') +
      words(637, y, bill, 43, ink, 'mono', 'end');
    return (
      dots(58, 132, 666, 331) + circle(553, 274, 218, red) +
      group(
        'rotate(-6 400 300)',
        `<path d="${edge}" fill="${paper}" ${line(ink, 2.2)}/>` +
          words(400, 153, '225 coding exercises', 56, ink, 'serif') +
          path('M159 188H641M159 250H641M159 430H641', ink, 2.2, dash) +
          words(163, 229, 'MODEL', 24, ink, 'mono', 'start') +
          words(427, 229, 'SOLVED', 24, ink, 'mono', 'end') +
          words(637, 229, 'API BILL', 24, ink, 'mono', 'end') +
          row(319, 'R1', '56.9%', '$5.42') +
          row(395, 'o1', '61.7%', '$186.50') +
          path('M634 277C524 253 460 306 515 331C579 361 692 310 639 282C614 269 562 265 526 282', red, 4.5) +
          repeat(80, (i) => box(185 + i * 5.4, 455, [2, 1, 4, 1, 3, 2, 4][i % 7], 39, ink))
      ) +
      cross(54, 75) + cross(736, 503)
    );
  }


  function reasoning() {
    const score = (y, label, value) => {
      const fill = value * 35;
      return (
        words(105, y, label, 42, ink, 'serif', 'start') +
        words(694, y, value.toFixed(1) + ' / 15', 31, ink, 'mono', 'end') +
        repeat(
          15,
          (i) =>
            box(104 + i * 40, y + 27, 35, 77, paper, line()) +
            box(
              104 + i * 40,
              y + 27,
              Math.min(35, Math.max(0, fill - i * 35)),
              77,
              y > 300 ? red : ink,
              line(ink, 0.8)
            )
        )
      );
    };
    return (
      dots(48, 76, 704, 450) +
      box(73, 87, 654, 427, paper) +
      path('M104 96H700M104 507H700', ink, 2) +
      score(171, 'GPT-4o', 1.8) +
      score(349, 'o1', 11.1)
    );
  }

  function coding(e) {
    const checklist =
      box(0, 0, 264, 164, paper, line(ink, 2)) +
      repeat(
        3,
        (i) =>
          circle(24, 33 + i * 48, 7, i === 2 ? red : ink) +
          words(46, 42 + i * 48, ['Plan', 'Simulate', 'Revise'][i], 32, ink, 'mono', 'start')
      );
    return (
      dots(52, 292, 308, 238) +
      circle(561, 213, 186, red) +
      picture(e, 169, 89, 526, 395, '', true) +
      group('translate(76 354) rotate(-6 130 81)', checklist) +
      path('M384 496H697V408', ink, 1.4) +
      caption(524, 529, 'SOL 1709') +
      cross(76, 90) +
      cross(735, 532)
    );
  }

  function vortex() {
    // A schematic of a stretching vortex, not a numerical solution.
    const stream = (angle, phase) => {
      let d = '';
      for (let j = 0; j <= 155; j++) {
        const t = j / 155,
          r = 287 * (1 - t) ** 2.5 + 19;
        const a = angle + t * (4 + 9 * t) + phase;
        const x = 385 + r * Math.cos(a) + 18 * Math.sin(5 * t);
        const y = 134 + 410 * t + r * 0.265 * Math.sin(a);
        d += (j ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
      }
      return d;
    };
    return (
      dots(109, 67, 465, 469) +
      circle(491, 303, 207, red) +
      group(
        'rotate(13 400 300)',
        path('M385 24V569', ink, 1, dash) +
          repeat(23, (i) => path(stream((2 * Math.PI * i) / 23, 0), ink, i % 4 === 0 ? 2.6 : 1.05)) +
          repeat(4, (i) => path(stream((2 * Math.PI * i) / 4, 0.055), ink, 0.75)) +
          path('M367 521v64m-9-11 9 11 9-11', ink, 2.4)
      ) +
      cross(58, 78) +
      cross(733, 526)
    );
  }

  function warning() {
    const letter =
      box(0, 0, 441, 337, paper, line(ink, 2)) +
      words(34, 60, 'OpenAI', 40, ink, 'serif', 'start') +
      words(402, 60, 'Anthropic', 40, ink, 'serif', 'end') +
      path('M32 84H409') +
      words(221, 128, '5 DECEMBER 2026', 26) +
      repeat(6, (i) => box(33, 163 + i * 21, i === 5 ? 153 : 374, 3, ink));
    const envelope =
      `<path d="M90 269L401 58L707 269V540H90Z" fill="${ink}" stroke="${ink}" stroke-width="2.5"/>` +
      group('translate(184 51) rotate(6 220 148)', letter) +
      `<path d="M90 269L398 435L707 269V540H90Z" fill="${paper}" stroke="${ink}" stroke-width="2.5"/>` +
      `<path d="M90 540L365 378Q399 357 434 378L707 540Z" fill="${paper}" stroke="${ink}" stroke-width="2.5"/>`;
    const seal =
      circle(400, 400, 94, red) +
      circle(400, 400, 81, 'none', line(ink, 1.8)) +
      path('M370 391v-23a30 30 0 0 1 60 0v23', ink, 12) +
      box(352, 381, 96, 67, ink, 'rx="5"') +
      circle(400, 409, 11, red) +
      box(396, 411, 8, 20, red);
    return dots(56, 124, 692, 383) + envelope + seal + cross(76, 68) + cross(723, 68);
  }

  function proof(e) {
    const grid = repeat(13, (r) =>
      repeat(17, (col) => {
        const k = r * 17 + col + 1;
        const prime =
          k > 1 &&
          !Array.from({ length: Math.floor(Math.sqrt(k)) - 1 }, (_, i) => i + 2).some((d) => k % d === 0);
        return circle(68 + col * 27, 87 + r * 35, prime ? 6 : 2, prime ? ink : '#aaa69c');
      })
    );
    return (
      grid +
      circle(461, 310, 231, red) +
      group(
        'rotate(8 485 307)',
        box(314, 67, 362, 460, '#fff', line(ink, 1.5)) + picture(e, 323, 77, 343, 441, '', true)
      ) +
      group(
        'rotate(-6 301 439)',
        box(78, 379, 312, 116, paper, line(ink, 1.7)) +
          words(234, 453, '2, 3, 5, 7, 11, …', 47, ink, 'italic')
      ) +
      cross(736, 103) +
      cross(714, 544)
    );
  }

  const illustrations = {
    'mcculloch-pitts': neuron,
    'turing-test': turing,
    perceptron,
    'samuel-checkers': checkers,
    'nearest-neighbour': neighbour,
    'jelinek-speech': speech,
    backprop,
    lenet: mail,
    svm,
    lstm: memory,
    'amazon-item-to-item': books,
    'darpa-grand-challenge': stanley,
    imagenet: imageNet,
    alexnet: alexNet,
    gans,
    alphago: alphaGo,
    transformer: attention,
    'gender-shades': genderShades,
    'gpt-3': fewShot,
    alphafold2: folding,
    'stable-diffusion': diffusion,
    chatgpt: chat,
    o1: reasoning,
    'nobel-2024': nobel,
    'deepseek-r1': deepSeek,
    'claude-code': coding,
    'ns-forced-blowup': vortex,
    'riemann-alpoge': proof,
    'crypto-weakness': warning,
  };

  function plate(event) {
    const frame = document.createElement('div');
    frame.className = 'plate';
    frame.setAttribute('role', 'img');
    frame.setAttribute('aria-label', event.alt);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 800 600');
    svg.setAttribute('aria-hidden', 'true');
    const draw = illustrations[event.id];
    const fillId = event.id + '-dots';
    const defs = texture(fillId, 13, 1.1, '#adaba3');
    const drawing = draw(event);
    svg.innerHTML = '<defs>' + defs + '</defs>' + drawing.replaceAll('url(#dots)', 'url(#' + fillId + ')');
    frame.append(svg);
    if (event.id === 'mcculloch-pitts') {
      const canvas = document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 1200;
      drawNeuron(canvas);
      frame.append(canvas);
    }
    return frame;
  }
  return { plate, nearest, goBoard, moveName, illustrations };
})();
