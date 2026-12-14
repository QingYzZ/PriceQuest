// The canvas has a 480 by 125 drawing grid. CSS controls its displayed size.
(() => {
  const canvas = document.getElementById('mountains');
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;

  // Keep the same scenery on each page load.
  let seed = 44;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }

  function block(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
  }

  // Sky and stars
  const sky = ctx.createLinearGradient(0, 0, 0, 100);
  const colors = ['midnightblue', 'slateblue', 'palevioletred', 'lightsalmon', 'moccasin'];
  colors.forEach((color, i) => sky.addColorStop(i / (colors.length - 1), color));
  block(0, 0, width, height, sky);

  for (let n = 0; n < 130; n++) {
    const x = random() * width;
    const y = random() * 49;
    block(x, y, 1, 1, 'peachpuff');
    if (n % 11 === 0) {
      block(x - 1, y, 3, 1, 'moccasin');
      block(x, y - 1, 1, 3, 'lemonchiffon');
    }
  }

  // Sunset and clouds
  const glow = ctx.createRadialGradient(362, 60, 12, 362, 60, 80);
  glow.addColorStop(0, 'sandybrown');
  glow.addColorStop(1, 'transparent');
  ctx.globalAlpha = 0.6;
  block(280, 0, 164, height, glow);
  ctx.globalAlpha = 1;

  const radius = 24;
  for (let y = -radius; y <= radius; y++) {
    const r = Math.round(Math.sqrt(radius * radius - y * y));
    block(362 - r, 60 + y, 2 * r + 1, 1, y < 5 ? 'lemonchiffon' : 'navajowhite');
  }

  ctx.globalAlpha = 0.5;
  for (let n = 0; n < 17; n++) {
    const x = 202 + random() * 290;
    const y = 23 + random() * 49;
    for (let j = 0; j < 8; j++) {
      block(x + random() * 25, y + random() * 4, 3 + random() * 19, 1, 'lightsalmon');
    }
  }
  ctx.globalAlpha = 1;

  // Fill the area below each ridge and highlight the slopes facing the sun.
  function ridge(points, base, light) {
    let drift = 0;
    for (let i = 1; i < points.length; i++) {
      const [a, h] = points[i - 1];
      const [b, k] = points[i];
      for (let x = a; x < b; x++) {
        drift = drift * 0.8 + random() * 2 - 1;
        const y = h + (k - h) * (x - a) / (b - a) + drift;
        block(x, y, 1, height, base);
        if ((k > h) === (x < 362)) block(x, y, 1, random() * 5 + 1, light);
      }
    }
  }

  ridge([[0, 53], [218, 44], [252, 64], [281, 48], [303, 71], [315, 63],
    [349, 82], [378, 72], [392, 77], [432, 41], [480, 67]], 'rebeccapurple', 'palevioletred');
  ridge([[0, 60], [231, 72], [258, 55], [304, 81], [319, 75],
    [353, 88], [393, 84], [441, 56], [480, 64]], 'darkslateblue', 'mediumpurple');
  ridge([[0, 72], [247, 58], [279, 73], [300, 87], [337, 93],
    [384, 96], [428, 76], [480, 55]], 'midnightblue', 'darkslateblue');

  // Lake reflections
  block(0, 94, width, 31, 'slateblue');
  for (let i = 0; i < 350; i++) {
    const y = 94 + random() * 31;
    const x = 255 + random() * 200;
    const length = random() * 9 + 1;
    const inSunlight = Math.abs(x - 358) < random() * 23;
    const color = inSunlight ? 'peachpuff' : random() < 0.5 ? 'darkslateblue' : 'palevioletred';
    block(x, y, length, 1, color);
  }

  // Trees along the shore
  function pine(x, y, h, color) {
    block(x, y - h, 1, h, color);
    for (let j = 2; j < h - 1; j++) {
      const r = (j / 6 + h / 20) * (0.7 + 0.3 * Math.sin(j * 1.4)) + random();
      block(x - r, y - h + j, 2 * r, 1, color);
    }
  }

  for (let x = 0; x < width; x++) {
    const d = Math.abs(x - 356);
    if (d < 40) continue;
    const y = 103 - (Math.min(d, 131) - 40) * 0.3 + Math.sin(x / 8);
    block(x, y, 1, 24, 'midnightblue');
    if (random() < 0.3) pine(x, y + 1, 5 + random() * Math.min(d, 130) / 4, 'midnightblue');
  }

  for (let x = 0; x < width; x++) {
    const slope = Math.min(105, Math.max(0, Math.abs(x - 350) - 35));
    const y = 126 - slope * 0.4 + Math.sin(x / 9) * 3;
    block(x, y, 1, 50, 'black');
    if (random() < 0.2) pine(x, y + 2, random() * 33 + 9, 'black');
  }
  pine(454, 95, 70, 'black');
  pine(267, 108, 52, 'black');

  // Lookout tower, cabin lights and flag
  const ink = 'black';
  for (let j = 0; j < 26; j++) {
    block(405 - j / 9, 69 + j, 2, 1, ink);
    block(417 + j / 9, 69 + j, 2, 1, ink);
    block(405 + j * 0.5, 69 + j, 1, 1, ink);
    block(417 - j * 0.5, 69 + j, 1, 1, ink);
  }
  block(400, 68, 24, 2, ink);
  block(404, 60, 16, 8, ink);
  for (let j = 0; j < 3; j++) block(406 + j * 4, 62, 3, 4, 'moccasin');
  for (let j = 0; j < 6; j++) block(410 - j * 1.6, 55 + j, 4 + j * 3.2, 1, ink);
  block(411, 44, 1, 12, ink);
  block(412, 44, 7, 4, 'coral');
  block(419, 45, 4, 3, 'coral');
})();
