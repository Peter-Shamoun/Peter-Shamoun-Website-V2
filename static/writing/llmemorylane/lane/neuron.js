// An original pen drawing. The trunk paths are fixed, the same seed grows
// the smaller branches at every resolution. Draw once, never per scroll.
function drawNeuron(canvas) {
  const c = canvas.getContext('2d');
  const ink = '#1b1a16',
    paper = '#f8f5eb';
  const resolution = canvas.width / 800;
  c.scale(resolution, resolution);
  c.lineCap = c.lineJoin = 'round';
  let seed = 851197;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const r = (a, b) => a + rand() * (b - a);
  const dot = (x, y, size, colour) => {
    c.fillStyle = colour;
    c.beginPath();
    c.arc(x, y, size, 0, Math.PI * 2);
    c.fill();
  };

  function stroke(a, b, width, colour) {
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.lineWidth = width;
    c.strokeStyle = colour;
    c.stroke();
  }

  // Vary the width at joints, make fine marks parallel to the nerve fibre.
  function pen(a, b, w1, w2) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3);
    let p = a;
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        k = 1 - t;
      const width = (k * w1 + t * w2) * r(0.86, 1.08);
      const q = [0, 1].map((j) => k * a[j] + t * b[j] + r(-0.65, 0.65) * Math.min(1, width));
      stroke(p, q, width, ink);
      if (width > 4) {
        for (let j = 0; j < width * 0.35; j++) {
          const x = r(-0.5, 0.5) * width,
            y = r(-0.5, 0.5) * width;
          stroke([p[0] + x, p[1] + y], [q[0] + x, q[1] + y], r(0.3, 1.1), 'rgba(25,24,19,.6)');
        }
      }
      p = q;
    }
  }

  function twig(point, angle, len, width, level) {
    const steps = Math.ceil(len / 5);
    let p = point,
      a = angle;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      a += r(-0.42, 0.42) + (angle - a) * 0.29;
      const l = r(3, 7);
      const q = [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l];
      if (q[0] < 14 || q[0] > 782 || q[1] < 15 || q[1] > 565) return;
      const w = Math.max(0.55, width * (1 - t * 0.8));
      pen(p, q, w, w * 0.95);
      if (level && i > 1 && rand() < 0.15) {
        twig(q, a + (rand() < 0.5 ? -1 : 1) * r(0.36, 1.23), len * r(0.24, 0.67), w * 0.67, level - 1);
      } else if (rand() < 0.34) {
        const x = r(-3.2, 3.2);
        dot(q[0] + x, q[1] + r(-2, 2), r(0.25, 0.92), ink);
      }
      p = q;
    }
    if (rand() > 0.68) dot(...p, r(0.55, 1.75), ink);
  }

  function trunk(points, width = 22, branches = true) {
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1],
        b = points[j],
        d = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const w = (i) => Math.max(1, (width / (1 + i * 0.82)) * (1.15 - i / points.length));
      pen(a, b, w(j - 1), w(j));
      if (!branches || j === 1) continue;
      const sign = j % 2 ? -1 : 1;
      twig(b, d + sign * r(0.4, 1.2), r(43, 93), Math.max(1.6, w(j) * 0.8), 3);
      twig(b, d - sign * r(0.2, 0.99), r(22, 68), Math.max(1.3, w(j) * 0.7), 2);
      if (j === points.length - 1) twig(b, d, 58, 1.9, 3);
    }
  }

  const centre = [346, 306];
  trunk([centre, [313, 273], [291, 218], [268, 198], [254, 146], [220, 113], [197, 76]]);
  trunk(
    [
      [280, 207],
      [222, 204],
      [192, 177],
      [140, 165],
      [112, 167],
    ],
    9
  );
  trunk([centre, [331, 269], [349, 208], [334, 159], [354, 117], [349, 79]], 19);
  trunk([centre, [383, 273], [409, 225], [459, 204], [485, 168], [530, 145], [577, 111]], 29);
  trunk(
    [
      [414, 221],
      [422, 176],
      [443, 142],
      [452, 102],
    ],
    10
  );
  trunk([centre, [304, 291], [254, 281], [186, 245], [146, 257], [103, 231], [68, 240]], 24);
  trunk([centre, [316, 331], [261, 330], [216, 360], [169, 361], [122, 396], [94, 394]], 21);
  trunk(
    [
      [213, 361],
      [182, 332],
      [141, 327],
      [111, 298],
    ],
    9
  );
  trunk([centre, [328, 346], [305, 374], [287, 425], [259, 449], [243, 490], [204, 514]], 26);
  trunk(
    [
      [292, 416],
      [255, 408],
      [220, 431],
      [174, 443],
    ],
    9
  );
  trunk([centre, [361, 347], [390, 384], [380, 427], [412, 476], [406, 498]], 20);
  trunk(
    [
      [388, 394],
      [431, 409],
      [464, 446],
      [516, 464],
    ],
    10
  );
  trunk([centre, [388, 301], [435, 294], [481, 254], [541, 254], [584, 233], [636, 225]], 17);
  // The axon has a clear route out of the tangle.
  const axon = [
    centre,
    [389, 324],
    [433, 349],
    [473, 346],
    [508, 367],
    [560, 376],
    [590, 365],
    [639, 382],
    [683, 370],
    [745, 370],
  ];
  trunk(axon, 17, false);
  for (let n = 0; n < 4; n++) {
    const [x, y] = axon[n + 5];
    twig([x, y], n % 2 ? 0.84 : -0.9, 56, 1.9, 2);
  }

  // Cell body and nucleus. Small broken strokes give the quality of a print.
  c.fillStyle = ink;
  c.fill(
    new Path2D(
      'M293 284Q320 284 320 242Q338 283 352 274Q370 274 399 249Q371 291 411 298Q376 303 414 340Q355 313 376 369Q340 317 310 370Q323 316 278 329Q331 309 293 284Z'
    )
  );
  dot(346, 307, 36, ink);
  for (let j = 0; j < 1600; j++) {
    const a = r(0, 6.283),
      d = r(8, 50);
    const x = 346 + Math.cos(a) * d,
      y = 307 + Math.sin(a) * d * 0.93;
    const colour = d > 35 ? 'rgba(25,24,20,.72)' : 'rgba(250,245,229,.55)';
    if (d < 35 || rand() > 0.35)
      stroke([x, y], [x + Math.cos(a) * r(1, 4), y + Math.sin(a) * r(1, 4)], r(0.3, 1), colour);
  }
  dot(343, 304, 19, ink);
  dot(343, 304, 16.5, paper);
  dot(343, 304, 14, ink);
  dot(345, 302, 11, paper);
  for (let n = 0; n < 140; n++) {
    const a = r(0, 6.28),
      k = r(3, 14);
    dot(345 + Math.cos(a) * k, 302 + Math.sin(a) * k, r(0.35, 1.5), ink);
  }
  dot(341, 305, 6, ink);
}
