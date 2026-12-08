import * as THREE from 'three';

const INK = '#261E1C';
const PAPER_WHITE = '#FCF9F4';
const HEART_RED = '#DF3948';
const HEART_PINK = '#F28AA4';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function loadArtImage(path) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = path;
  });
}

function imageToCutoutTexture(img, w, h) {
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  // Subtle printed cotton-paper fiber texture clipped strictly inside the cutout silhouette
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  applyPaperGrain(ctx, w, h, 888, 0.028);
  ctx.restore();
  return toTexture(c, { isCutout: true });
}

function toTexture(canvas, { isCutout = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (isCutout) {
    tex.premultiplyAlpha = false;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Adds subtle cotton-paper fiber grain and gentle cardstock vignette
 * so every spread looks like real 300gsm craft paper.
 */
function applyPaperGrain(ctx, w, h, seed = 101, strength = 0.045) {
  const rand = mulberry32(seed);
  ctx.save();
  for (let i = 0; i < 1600; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 3 + rand() * 14;
    const angle = rand() * Math.PI * 2;
    const light = rand() > 0.5;
    ctx.strokeStyle = light
      ? `rgba(255, 252, 245, ${strength * 1.1})`
      : `rgba(85, 65, 50, ${strength})`;
    ctx.lineWidth = 0.8 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  // Subtle folded-paper edge warmth
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, w * 0.72);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(1, 'rgba(65, 45, 30, 0.09)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/**
 * Draws the subtle handmade white craft margin seen on glued cardstock pages in the reference.
 */
function drawPaperMargin(ctx, w, h, pad = 28) {
  ctx.save();
  ctx.strokeStyle = PAPER_WHITE;
  ctx.lineWidth = pad * 2;
  ctx.strokeRect(0, 0, w, h);

  // Subtle inner edge crease line
  ctx.strokeStyle = 'rgba(70, 55, 45, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  ctx.restore();
}

/**
 * Generates an authentic hand-cut white paper cutout with crisp die-cut cardstock margin
 * around the drawn character artwork.
 */
function createDieCutCanvas(w, h, drawFn, borderPx = 18) {
  const art = createCanvas(w, h);
  const artCtx = art.getContext('2d');
  artCtx.lineCap = 'round';
  artCtx.lineJoin = 'round';
  drawFn(artCtx, w, h);

  // Solid white silhouette of the art
  const whiteMask = createCanvas(w, h);
  const wmCtx = whiteMask.getContext('2d');
  wmCtx.drawImage(art, 0, 0);
  wmCtx.globalCompositeOperation = 'source-in';
  wmCtx.fillStyle = PAPER_WHITE;
  wmCtx.fillRect(0, 0, w, h);

  // Soft warm-grey outer edge mask for realistic scissors-cut cardstock thickness
  const rimMask = createCanvas(w, h);
  const rmCtx = rimMask.getContext('2d');
  rmCtx.drawImage(art, 0, 0);
  rmCtx.globalCompositeOperation = 'source-in';
  rmCtx.fillStyle = '#C9BFB5';
  rmCtx.fillRect(0, 0, w, h);

  const out = createCanvas(w, h);
  const outCtx = out.getContext('2d');

  const steps = 24;
  // Outer faint paper cut rim
  const rimR = borderPx + 3;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    outCtx.drawImage(rimMask, Math.cos(a) * rimR, Math.sin(a) * rimR);
  }
  // Thick crisp white die-cut paper margin (two rings to prevent any pinhole gap)
  for (const r of [borderPx, borderPx * 0.52]) {
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      outCtx.drawImage(whiteMask, Math.cos(a) * r, Math.sin(a) * r);
    }
  }
  outCtx.drawImage(whiteMask, 0, 0);

  // Subtle paper texture clipped inside the die-cut silhouette
  outCtx.save();
  outCtx.globalCompositeOperation = 'source-atop';
  applyPaperGrain(outCtx, w, h, 777, 0.03);
  outCtx.restore();

  // Sharp inked character art centered cleanly inside white die-cut border
  outCtx.drawImage(art, 0, 0);
  return out;
}

// ============================================================================
// Hand-drawn comic illustration primitives
// ============================================================================

function drawHeart(ctx, x, y, size, fill = HEART_RED, stroke = INK, lineWidth = 4) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  const s = size;
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s * 0.05, -s * 0.15, -s * 0.95, -s * 0.2, -s * 0.95, s * 0.42);
  ctx.bezierCurveTo(-s * 0.95, s * 0.95, -s * 0.25, s * 1.25, 0, s * 1.55);
  ctx.bezierCurveTo(s * 0.25, s * 1.25, s * 0.95, s * 0.95, s * 0.95, s * 0.42);
  ctx.bezierCurveTo(s * 0.95, -s * 0.2, s * 0.05, -s * 0.15, 0, s * 0.35);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke && lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  // Tiny glossy highlight dot
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.beginPath();
  ctx.ellipse(-s * 0.42, s * 0.34, s * 0.14, s * 0.09, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCloud(ctx, x, y, scale = 1, fill = '#FFFFFF') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;

  ctx.beginPath();
  ctx.moveTo(-62, 18);
  ctx.bezierCurveTo(-78, 18, -82, -8, -56, -12);
  ctx.bezierCurveTo(-50, -38, -14, -44, 0, -24);
  ctx.bezierCurveTo(16, -46, 54, -36, 54, -10);
  ctx.bezierCurveTo(78, -8, 78, 18, 56, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSnowflake(ctx, x, y, r, color = '#5CA4D6') {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.5, r * 0.12);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x2 = Math.cos(a) * r;
    const y2 = Math.sin(a) * r;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Little chevron ticks
    const bx = Math.cos(a) * r * 0.58;
    const by = Math.sin(a) * r * 0.58;
    const tick = r * 0.28;
    ctx.beginPath();
    ctx.moveTo(bx + Math.cos(a + 0.7) * tick, by + Math.sin(a + 0.7) * tick);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.7) * tick, by + Math.sin(a - 0.7) * tick);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRibbonBow(ctx, x, y, scale = 1, fill = HEART_RED) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;

  // Left & right ribbon tails
  ctx.beginPath();
  ctx.moveTo(-6, 6);
  ctx.lineTo(-32, 34);
  ctx.lineTo(-14, 34);
  ctx.lineTo(0, 14);
  ctx.lineTo(14, 34);
  ctx.lineTo(32, 34);
  ctx.lineTo(6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left loop
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-18, -28, -56, -20, -48, 4);
  ctx.bezierCurveTo(-42, 22, -14, 16, 0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right loop
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(18, -28, 56, -20, 48, 4);
  ctx.bezierCurveTo(42, 22, 14, 16, 0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center knot
  ctx.beginPath();
  ctx.ellipse(0, 2, 10, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawRose(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Stem & leaves
  ctx.strokeStyle = '#3B8A55';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.quadraticCurveTo(4, 34, -2, 58);
  ctx.stroke();

  ctx.fillStyle = '#53A86C';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(-14, 32, 14, 7, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(14, 38, 13, 6.5, 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bud petals
  ctx.fillStyle = HEART_RED;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#991F2D';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0.3, Math.PI * 1.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(1, 0, 4.5, 0.6, Math.PI * 2.1);
  ctx.stroke();
  ctx.restore();
}

function drawYellowBird(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#FBD746';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;

  // Little legs
  ctx.beginPath();
  ctx.moveTo(-4, 24);
  ctx.lineTo(-7, 38);
  ctx.moveTo(4, 24);
  ctx.lineTo(7, 38);
  ctx.stroke();

  // Body
  ctx.beginPath();
  ctx.ellipse(0, 12, 13, 15, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Big cheerful beak + head
  ctx.beginPath();
  ctx.ellipse(-6, -12, 19, 13, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head feathers tuft
  ctx.beginPath();
  ctx.moveTo(4, -22);
  ctx.lineTo(12, -32);
  ctx.moveTo(8, -20);
  ctx.lineTo(18, -25);
  ctx.stroke();

  // Tiny happy eye & smile
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-6, -15, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-13, -8, 6, 0.1, Math.PI * 0.75);
  ctx.stroke();
  ctx.restore();
}

/**
 * Signature adorable comic-strip white beagle character.
 * Drawn facing right by default; set flipX=true to face left.
 */
function drawBeagle(
  ctx,
  x,
  y,
  scale = 1,
  {
    flipX = false,
    hat = 'none',
    holdingHeart = false,
    mood = 'happy',
    pose = 'stand',
    collarColor = HEART_RED,
    blush = true,
  } = {}
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX ? -scale : scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const outline = 6.5;

  // Tail
  ctx.strokeStyle = INK;
  ctx.lineWidth = outline;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-36, 62);
  ctx.quadraticCurveTo(-60, 50, -56, 30);
  ctx.quadraticCurveTo(-46, 36, -34, 48);
  ctx.fill();
  ctx.stroke();

  if (pose === 'sit') {
    // Cozy seated pear-shaped body
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-26, -6);
    ctx.bezierCurveTo(-46, 20, -48, 76, -16, 92);
    ctx.bezierCurveTo(18, 98, 44, 86, 40, 62);
    ctx.bezierCurveTo(38, 30, 26, 4, 14, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute black spot on back
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(-30, 38, 10, 16, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Extended sitting foot
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(30, 86, 26, 13, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Little toe lines
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(46, 80);
    ctx.lineTo(54, 84);
    ctx.moveTo(44, 88);
    ctx.lineTo(53, 90);
    ctx.stroke();
    ctx.lineWidth = outline;

    // Front resting paw
    ctx.beginPath();
    ctx.ellipse(2, 46, 12, 22, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Standing body
    // Back foot
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(-6, 98, 22, 12, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Plump standing torso
    ctx.beginPath();
    ctx.moveTo(-22, -8);
    ctx.bezierCurveTo(-42, 16, -42, 72, -16, 88);
    ctx.bezierCurveTo(12, 95, 34, 82, 32, 44);
    ctx.bezierCurveTo(30, 14, 22, 2, 12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft belly shading
    ctx.fillStyle = 'rgba(180, 165, 150, 0.14)';
    ctx.beginPath();
    ctx.ellipse(-10, 52, 16, 26, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Black back spot
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(-28, 34, 9, 15, 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Front foot
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(16, 100, 24, 12, -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(31, 95);
    ctx.lineTo(39, 98);
    ctx.moveTo(30, 102);
    ctx.lineTo(38, 104);
    ctx.stroke();
    ctx.lineWidth = outline;
  }

  // Collar
  ctx.fillStyle = collarColor;
  ctx.beginPath();
  ctx.roundRect(-22, -12, 40, 13, 6);
  ctx.fill();
  ctx.stroke();

  // Head + signature rounded snout facing right
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-26, -12);
  ctx.bezierCurveTo(-48, -28, -48, -82, -14, -96);
  ctx.bezierCurveTo(14, -108, 34, -94, 40, -76);
  // Snout bridge
  ctx.bezierCurveTo(68, -74, 84, -56, 78, -32);
  ctx.bezierCurveTo(72, -12, 44, -6, 14, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft cheek shadow under snout
  ctx.fillStyle = 'rgba(170, 155, 145, 0.13)';
  ctx.beginPath();
  ctx.ellipse(26, -22, 24, 8, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Shiny black button nose
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(76, -54, 11.5, 9, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(74, -57, 3.6, 2.2, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Happy smile
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(34, -22);
  ctx.quadraticCurveTo(50, -14, 62, -26);
  ctx.stroke();

  // Rosy cheek blush
  if (blush) {
    ctx.fillStyle = 'rgba(244, 138, 155, 0.45)';
    ctx.beginPath();
    ctx.ellipse(26, -34, 11, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive eyes
  if (mood === 'happy' || mood === 'love') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(20, -56, 8, Math.PI * 1.15, Math.PI * 1.88);
    ctx.stroke();
  } else {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(20, -56, 5.2, 7.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(21.5, -59, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Classic black floppy drop ear
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-22, -66);
  ctx.bezierCurveTo(-48, -60, -58, -18, -36, -2);
  ctx.bezierCurveTo(-18, 10, -4, -10, -8, -42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-36, -42);
  ctx.quadraticCurveTo(-42, -20, -32, -10);
  ctx.stroke();

  // Arms / holding heart
  ctx.strokeStyle = INK;
  ctx.lineWidth = outline;
  if (holdingHeart) {
    drawHeart(ctx, 48, 6, 36, HEART_RED, INK, 5);
    // Cute paws hugging the heart
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(22, 32, 16, 10, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (pose !== 'sit') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(12, 34, 11, 20, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Hats & bows
  if (hat === 'redCap') {
    ctx.fillStyle = HEART_RED;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(-6, -90, 32, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Fluffy cuff
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(-40, -96, 68, 16, 8);
    ctx.fill();
    ctx.stroke();
    // Pom-pom
    ctx.beginPath();
    ctx.arc(-6, -124, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'tealBeanie') {
    // Tall cozy ribbed teal knit beanie from Spread 2
    ctx.fillStyle = '#2B8E9C';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-34, -84);
    ctx.bezierCurveTo(-36, -138, -22, -158, -4, -156);
    ctx.bezierCurveTo(16, -154, 28, -130, 26, -84);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Knit rib lines
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 3;
    for (const rx of [-18, -4, 10]) {
      ctx.beginPath();
      ctx.moveTo(rx, -144);
      ctx.lineTo(rx, -92);
      ctx.stroke();
    }
    // Folded brim
    ctx.fillStyle = '#38A6B5';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.roundRect(-38, -96, 68, 20, 9);
    ctx.fill();
    ctx.stroke();
    // Pom-pom
    ctx.fillStyle = '#FCF9F4';
    ctx.beginPath();
    ctx.arc(-4, -162, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'redWinter') {
    ctx.fillStyle = '#DB3D4C';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(-6, -86, 34, Math.PI * 1.0, Math.PI * 2.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cozy white fur trim
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(-42, -94, 72, 18, 9);
    ctx.fill();
    ctx.stroke();
    // Pom-pom hanging slightly back
    ctx.beginPath();
    ctx.arc(-32, -118, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'redBow') {
    drawRibbonBow(ctx, -18, -98, 0.72, HEART_RED);
  } else if (hat === 'pinkBow') {
    drawRibbonBow(ctx, -12, -98, 0.78, HEART_PINK);
  }

  ctx.restore();
}

/**
 * Spread 3 signature stargazing seated couple (two beagles sitting close together).
 */
function drawStarryCouple(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const drawSeated = (ox, oy, tilt, hasBow) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(tilt);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.5;

    // Plump white body (viewed gently from behind/side)
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-30, -10);
    ctx.bezierCurveTo(-50, 20, -48, 86, -12, 98);
    ctx.bezierCurveTo(22, 102, 48, 84, 42, 34);
    ctx.bezierCurveTo(38, 6, 26, -6, 16, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute back black spot
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(4, 34, 15, 22, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Round sitting paws poking at bottom
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(-26, 94, 18, 11, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(26, 94, 18, 11, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Collar stripe
    ctx.fillStyle = HEART_RED;
    ctx.beginPath();
    ctx.roundRect(-24, -16, 48, 12, 6);
    ctx.fill();
    ctx.stroke();

    // Rounded head looking up toward the moon
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, -64, 46, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Floppy black ears on both sides
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(-42, -40, 16, 32, 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(42, -40, 16, 32, -0.28, 0, Math.PI * 2);
    ctx.fill();

    // Cute tiny red ribbon bow on left beagle
    if (hasBow) {
      drawRibbonBow(ctx, -22, -110, 0.68, HEART_RED);
    }

    ctx.restore();
  };

  drawSeated(-58, 4, 0.07, true);
  drawSeated(54, 8, -0.07, false);
  // Little floating glowing heart between their heads
  drawHeart(ctx, -2, -138, 22, HEART_RED, INK, 4);
  ctx.restore();
}

/**
 * Spread 4 adorable dinosaur onesie beagles (coral-red dino & spotted green dino).
 */
function drawDinoBeagle(ctx, x, y, scale = 1, { flipX = false, variant = 'green' } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX ? -scale : scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const isGreen = variant === 'green';
  const suitMain = isGreen ? '#5CA663' : '#EA5D66';
  const suitBelly = isGreen ? '#B9E29B' : '#FFD2C9';
  const suitSpot = isGreen ? '#3E7A45' : '#C93A46';
  const spikeColor = isGreen ? '#E9D66B' : '#FFBF69';

  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.5;

  // Curved dino tail behind body
  ctx.fillStyle = suitMain;
  ctx.beginPath();
  ctx.moveTo(-26, 46);
  ctx.bezierCurveTo(-76, 56, -106, 78, -96, 94);
  ctx.bezierCurveTo(-76, 102, -40, 92, -18, 78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dorsal dino spikes along back & tail
  ctx.fillStyle = spikeColor;
  const spikes = [
    [-22, -96, -0.4],
    [-46, -68, -0.9],
    [-48, -26, -1.2],
    [-42, 16, -1.35],
    [-64, 54, -1.0],
    [-84, 68, -0.9],
  ];
  for (const [sx, sy, rot] of spikes) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-11, 8);
    ctx.lineTo(0, -14);
    ctx.lineTo(11, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Plump dino onesie body
  ctx.fillStyle = suitMain;
  ctx.beginPath();
  ctx.moveTo(-26, -12);
  ctx.bezierCurveTo(-48, 16, -46, 86, -14, 96);
  ctx.bezierCurveTo(22, 102, 44, 82, 38, 38);
  ctx.bezierCurveTo(34, 8, 22, -6, 12, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft pastel tummy patch
  ctx.fillStyle = suitBelly;
  ctx.beginPath();
  ctx.ellipse(16, 44, 18, 32, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Cute dino onesie spots
  ctx.fillStyle = suitSpot;
  ctx.beginPath();
  ctx.arc(-20, 26, 8, 0, Math.PI * 2);
  ctx.arc(-14, 58, 11, 0, Math.PI * 2);
  ctx.arc(-58, 74, 7, 0, Math.PI * 2);
  ctx.fill();

  // Onesie booties/feet
  ctx.fillStyle = suitMain;
  ctx.beginPath();
  ctx.ellipse(-6, 98, 22, 12, 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(22, 100, 24, 12, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dino hood wrapping head
  ctx.fillStyle = suitMain;
  ctx.beginPath();
  ctx.arc(-6, -54, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute white beagle face peeking out of the dino hood!
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-8, -88);
  ctx.bezierCurveTo(24, -92, 46, -78, 50, -64);
  ctx.bezierCurveTo(72, -60, 82, -42, 74, -24);
  ctx.bezierCurveTo(64, -8, 34, -8, 6, -12);
  ctx.bezierCurveTo(-18, -16, -24, -68, -8, -88);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Peeking nose, blush, happy closed eye, smile
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(72, -44, 10.5, 8.2, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(70, -47, 3, 2, -0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(244, 138, 155, 0.48)';
  ctx.beginPath();
  ctx.ellipse(26, -30, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.arc(24, -50, 7.5, Math.PI * 1.15, Math.PI * 1.88);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(34, -20);
  ctx.quadraticCurveTo(48, -13, 58, -24);
  ctx.stroke();

  // Tiny hood eye button on top of dino hood
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(10, -94, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(12, -94, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Happy waving onesie sleeve/paw
  ctx.fillStyle = suitMain;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.ellipse(28, 22, 22, 12, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Spread 6 signature red scooter ride with both beagles!
 */
function drawScooterCouple(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Back passenger beagle hugging the driver
  ctx.save();
  ctx.translate(-78, -56);
  ctx.rotate(-0.08);
  drawBeagle(ctx, 0, 0, 0.86, { hat: 'pinkBow', mood: 'happy', pose: 'sit' });
  ctx.restore();

  // Front driver beagle leaning cheerfully forward
  ctx.save();
  ctx.translate(34, -68);
  ctx.rotate(0.06);
  drawBeagle(ctx, 0, 0, 0.9, { hat: 'redCap', mood: 'happy', pose: 'sit' });
  ctx.restore();

  // Fluttering scarf behind front driver
  ctx.fillStyle = '#F5C445';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(16, -68);
  ctx.quadraticCurveTo(-22, -78, -42, -62);
  ctx.lineTo(-34, -50);
  ctx.quadraticCurveTo(-12, -62, 18, -56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wheels (rear & front)
  const drawWheel = (wx, wy) => {
    ctx.fillStyle = '#2B2B2E';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(wx, wy, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F7F1E5';
    ctx.beginPath();
    ctx.arc(wx, wy, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#C93846';
    ctx.beginPath();
    ctx.arc(wx, wy, 9, 0, Math.PI * 2);
    ctx.fill();
  };
  drawWheel(-105, 86);
  drawWheel(116, 86);

  // Retro cherry-red Vespa scooter body
  ctx.fillStyle = '#DF3948';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.5;

  // Rear curved cowling + footboard + front leg shield
  ctx.beginPath();
  ctx.moveTo(-148, 72);
  ctx.bezierCurveTo(-152, 22, -108, 6, -42, 14);
  ctx.lineTo(10, 56);
  ctx.lineTo(66, 56);
  ctx.bezierCurveTo(78, 12, 86, -42, 92, -68);
  ctx.lineTo(120, -64);
  ctx.bezierCurveTo(122, -10, 126, 38, 150, 62);
  ctx.lineTo(132, 84);
  ctx.lineTo(-142, 84);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glossy white highlight stripe along side cowling
  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-124, 50);
  ctx.quadraticCurveTo(-86, 26, -42, 34);
  ctx.stroke();

  // Front mudguard fender
  ctx.fillStyle = '#E84D5B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(116, 76, 48, Math.PI * 1.08, Math.PI * 1.94);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cozy cream saddle seat
  ctx.fillStyle = '#F3DFC1';
  ctx.beginPath();
  ctx.roundRect(-114, -6, 134, 24, 12);
  ctx.fill();
  ctx.stroke();

  // Handlebar & vintage round headlight
  ctx.fillStyle = '#D8DCE0';
  ctx.beginPath();
  ctx.roundRect(76, -86, 48, 20, 10);
  ctx.fill();
  ctx.stroke();

  // Warm glowing headlight
  ctx.fillStyle = '#FFE985';
  ctx.beginPath();
  ctx.ellipse(126, -76, 12, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Driver's front paw gripping handlebar
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(84, -68, 15, 11, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

// ============================================================================
// Cover, Spreads (1..6), and Confession Reveal Artwork Generators
// ============================================================================

function createFrontCoverTexture(config) {
  const w = 1024;
  const h = 1024;
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');

  // Exact TikTok front cover (step_66_shot_2): clean matte white cardstock + centered soft pink watercolor heart
  ctx.fillStyle = '#FCF9F4';
  ctx.fillRect(0, 0, w, h);
  applyPaperGrain(ctx, w, h, 11, 0.045);

  ctx.save();
  ctx.translate(w * 0.5, h * 0.48);

  // Soft watercolor pastel-pink blush halo
  const halo = ctx.createRadialGradient(0, 20, 40, 0, 20, 320);
  halo.addColorStop(0, 'rgba(244, 154, 192, 0.42)');
  halo.addColorStop(0.65, 'rgba(246, 178, 208, 0.22)');
  halo.addColorStop(1, 'rgba(246, 178, 208, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 20, 320, 0, Math.PI * 2);
  ctx.fill();

  // Hand-painted centered pink/magenta watercolor heart
  const s = 235;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.42);
  ctx.bezierCurveTo(-s * 0.14, -s * 0.96, -s * 1.08, -s * 0.92, -s * 1.06, -s * 0.16);
  ctx.bezierCurveTo(-s * 1.04, s * 0.48, -s * 0.26, s * 0.86, 0, s * 1.16);
  ctx.bezierCurveTo(s * 0.26, s * 0.86, s * 1.04, s * 0.48, s * 1.06, -s * 0.16);
  ctx.bezierCurveTo(s * 1.08, -s * 0.92, s * 0.14, -s * 0.96, 0, -s * 0.42);
  ctx.closePath();

  const heartGrad = ctx.createRadialGradient(-30, -40, 30, 0, 30, 290);
  heartGrad.addColorStop(0, '#FCE3EE');
  heartGrad.addColorStop(0.55, '#F5B0CE');
  heartGrad.addColorStop(0.88, '#E77EB0');
  heartGrad.addColorStop(1, '#D55E98');
  ctx.fillStyle = heartGrad;
  ctx.fill();

  // Soft darker pink hand-sketched watercolor edge
  ctx.strokeStyle = 'rgba(198, 78, 138, 0.65)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.restore();

  // Subtle personalized signature ONLY if ?to=Name was explicitly supplied
  if (config.recipientName) {
    ctx.fillStyle = '#8F6A78';
    ctx.textAlign = 'center';
    ctx.font = '600 44px "Patrick Hand", cursive';
    ctx.fillText(`for ${config.recipientName}`, w * 0.5, 892);
  }

  return toTexture(c);
}

function createSpread1Assets() {
  const w = 1024;
  const h = 1024;

  // Top backdrop: Sky blue + clouds + brown-red doghouse on right
  const sky = createCanvas(w, h);
  const sCtx = sky.getContext('2d');
  const grad = sCtx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#85CBEB');
  grad.addColorStop(1, '#CEEFFB');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, w, h);

  drawCloud(sCtx, 230, 210, 1.55);
  drawCloud(sCtx, 560, 165, 1.2);
  drawCloud(sCtx, 810, 265, 1.1);

  // Classic red-brown wooden doghouse on right side
  sCtx.save();
  sCtx.translate(770, 745);
  sCtx.lineJoin = 'round';
  sCtx.lineCap = 'round';
  sCtx.strokeStyle = INK;
  sCtx.lineWidth = 7;

  // Side house body
  sCtx.fillStyle = '#B8543E';
  sCtx.beginPath();
  sCtx.moveTo(-160, 240);
  sCtx.lineTo(-140, -140);
  sCtx.lineTo(190, -140);
  sCtx.lineTo(190, 240);
  sCtx.closePath();
  sCtx.fill();
  sCtx.stroke();

  // Horizontal wooden plank lines
  sCtx.strokeStyle = 'rgba(65, 25, 15, 0.35)';
  sCtx.lineWidth = 4;
  for (let py = -90; py <= 200; py += 52) {
    sCtx.beginPath();
    sCtx.moveTo(-148, py);
    sCtx.lineTo(186, py);
    sCtx.stroke();
  }

  // Slanted darker roof
  sCtx.fillStyle = '#993D2D';
  sCtx.strokeStyle = INK;
  sCtx.lineWidth = 7;
  sCtx.beginPath();
  sCtx.moveTo(-190, -110);
  sCtx.lineTo(10, -295);
  sCtx.lineTo(220, -295);
  sCtx.lineTo(220, -110);
  sCtx.closePath();
  sCtx.fill();
  sCtx.stroke();

  // Roof ridge lines
  sCtx.strokeStyle = 'rgba(55, 18, 12, 0.4)';
  sCtx.lineWidth = 4;
  for (let ry = -245; ry <= -145; ry += 42) {
    sCtx.beginPath();
    sCtx.moveTo(-125 + (ry + 110) * -0.5, ry);
    sCtx.lineTo(212, ry);
    sCtx.stroke();
  }

  // Dark curved doorway
  sCtx.fillStyle = '#2B1F1C';
  sCtx.beginPath();
  sCtx.moveTo(-98, 240);
  sCtx.lineTo(-98, 84);
  sCtx.arc(-32, 84, 66, Math.PI, 0);
  sCtx.lineTo(34, 240);
  sCtx.closePath();
  sCtx.fill();
  sCtx.restore();

  applyPaperGrain(sCtx, w, h, 101);
  drawPaperMargin(sCtx, w, h, 26);

  // Bottom ground: Bright pastel yellow dotted with tiny red hearts
  const ground = createCanvas(w, h);
  const gCtx = ground.getContext('2d');
  gCtx.fillStyle = '#F7EE76';
  gCtx.fillRect(0, 0, w, h);

  const rand = mulberry32(102);
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const hx = 120 + col * 195 + (rand() - 0.5) * 65;
      const hy = 120 + row * 195 + (rand() - 0.5) * 65;
      const sz = 16 + rand() * 11;
      gCtx.save();
      gCtx.translate(hx, hy);
      gCtx.rotate((rand() - 0.5) * 0.45);
      drawHeart(gCtx, 0, 0, sz, HEART_RED, INK, 2.6);
      gCtx.restore();
    }
  }
  applyPaperGrain(gCtx, w, h, 103);
  drawPaperMargin(gCtx, w, h, 26);

  // Main Pop-Up Cutout: Two Snoopys + tiny yellow bird friend
  const mainCutout = createDieCutCanvas(
    1024,
    768,
    (ctx) => {
      drawBeagle(ctx, 320, 480, 1.72, { hat: 'redCap', mood: 'happy' });
      drawBeagle(ctx, 648, 485, 1.72, { flipX: true, holdingHeart: true, mood: 'love' });
      drawYellowBird(ctx, 840, 560, 1.45);
    },
    22
  );

  // Foreground accent pop-up: floating heart & little green grass tuft
  const frontCutout = createDieCutCanvas(
    512,
    384,
    (ctx) => {
      drawHeart(ctx, 256, 128, 62, HEART_RED, INK, 6);
    },
    18
  );

  return {
    sky: toTexture(sky),
    ground: toTexture(ground),
    mainCutout: toTexture(mainCutout, { isCutout: true }),
    frontCutout: null,
  };
}

function createSpreadCallingAssets(config) {
  const w = 1024;
  const h = 1024;

  // Exact TikTok "BELLE!!" -> "WIQIE!!" calling spread (user photo):
  // Pure white cardstock + hand-drawn comic speech bubble + delicate sketchy grass blades
  const sky = createCanvas(w, h);
  const sCtx = sky.getContext('2d');
  sCtx.fillStyle = '#FCFBF8';
  sCtx.fillRect(0, 0, w, h);

  // Delicate sketchy ink grass tufts matching the hand-drawn strokes in the photo
  const drawSketchGrass = (ctx, gx, gy, blades, height, spread = 24) => {
    ctx.save();
    ctx.strokeStyle = '#524B47';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const startX = gx - ((blades - 1) * spread) * 0.5;
    for (let i = 0; i < blades; i++) {
      const bx = startX + i * spread;
      const lean = (i - (blades - 1) * 0.5) * 4.5 + (i % 2 === 0 ? 5 : -4);
      const bh = height * (0.68 + ((i * 7) % 4) * 0.14);
      ctx.beginPath();
      ctx.moveTo(bx, gy);
      ctx.quadraticCurveTo(bx + lean * 0.45, gy - bh * 0.6, bx + lean, gy - bh);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawSketchGrass(sCtx, 200, 895, 5, 62, 22);
  drawSketchGrass(sCtx, 425, 860, 4, 54, 20);
  drawSketchGrass(sCtx, 625, 890, 5, 58, 22);
  drawSketchGrass(sCtx, 835, 875, 6, 66, 20);
  drawSketchGrass(sCtx, 515, 955, 5, 44, 22);

  // Hand-drawn comic speech bubble upper-right shouting "WIQIE!!"
  const shout = config.callName || 'WIQIE!!';
  sCtx.save();
  sCtx.translate(665, 338);
  sCtx.strokeStyle = '#2A2523';
  sCtx.lineWidth = 7.5;
  sCtx.lineCap = 'round';
  sCtx.lineJoin = 'round';
  sCtx.fillStyle = '#FFFFFF';

  // Soft white fill + authentic open-top Peanuts-style hand-drawn oval curve (matches user photo!)
  sCtx.beginPath();
  sCtx.ellipse(0, 0, 215, 112, -0.04, 0, Math.PI * 2);
  sCtx.fill();

  sCtx.beginPath();
  sCtx.ellipse(0, 0, 215, 112, -0.04, -0.35, Math.PI * 1.24);
  sCtx.stroke();

  // Small connecting shout bubble circle pointing down-left toward shouting Snoopy
  sCtx.beginPath();
  sCtx.ellipse(-86, 138, 26, 20, -0.18, 0, Math.PI * 2);
  sCtx.fill();
  sCtx.stroke();

  // Bold hand-lettered marker text inside speech bubble
  sCtx.fillStyle = '#24201E';
  sCtx.textAlign = 'center';
  sCtx.textBaseline = 'middle';
  const fontSz = shout.length > 10 ? 74 : shout.length > 7 ? 94 : 112;
  sCtx.font = `700 ${fontSz}px "Patrick Hand", "Comic Sans MS", cursive`;
  sCtx.fillText(shout, 4, 4);
  sCtx.restore();

  applyPaperGrain(sCtx, w, h, 151, 0.04);

  // Clean pure white lower flap with subtle sketchy grass & ground line beneath running Snoopy
  const ground = createCanvas(w, h);
  const gCtx = ground.getContext('2d');
  gCtx.fillStyle = '#FCFBF8';
  gCtx.fillRect(0, 0, w, h);

  drawSketchGrass(gCtx, 315, 185, 5, 42, 20);
  drawSketchGrass(gCtx, 650, 210, 4, 38, 22);
  drawSketchGrass(gCtx, 815, 340, 5, 44, 20);

  // Subtle hand-sketched ground dashes near Snoopy's running feet
  gCtx.strokeStyle = '#4A4441';
  gCtx.lineWidth = 4;
  gCtx.lineCap = 'round';
  gCtx.beginPath();
  gCtx.moveTo(495, 468);
  gCtx.quadraticCurveTo(615, 456, 745, 474);
  gCtx.stroke();
  gCtx.beginPath();
  gCtx.moveTo(220, 268);
  gCtx.quadraticCurveTo(285, 262, 350, 270);
  gCtx.stroke();

  applyPaperGrain(gCtx, w, h, 152, 0.04);

  // Procedural fallback cutouts (replaced seamlessly by ./art/spread_calling_belle.png & spread_calling_snoopy.png)
  const belleFallback = createDieCutCanvas(
    512,
    512,
    (ctx) => {
      drawBeagle(ctx, 256, 310, 1.45, { hat: 'redBow', mood: 'happy' });
    },
    18
  );
  const snoopyFallback = createDieCutCanvas(
    640,
    640,
    (ctx) => {
      drawBeagle(ctx, 320, 380, 1.75, { flipX: true, mood: 'happy' });
    },
    18
  );

  return {
    sky: toTexture(sky),
    ground: toTexture(ground),
    mainCutout: toTexture(belleFallback, { isCutout: true }),
    frontCutout: toTexture(snoopyFallback, { isCutout: true }),
    frontPos: { x: 0.34, z: 0.84, w: 1.14, h: 1.14 },
  };
}

function createSpread2Assets() {
  const w = 1024;
  const h = 1024;

  // Exact TikTok Spread 2 (step_11_shot_3): Crisp white paper with hand-drawn blue snowflakes
  const sky = createCanvas(w, h);
  const sCtx = sky.getContext('2d');
  sCtx.fillStyle = '#FCFBF8';
  sCtx.fillRect(0, 0, w, h);

  const flakes = [
    [190, 210, 46],
    [475, 155, 36],
    [765, 225, 50],
    [300, 430, 38],
    [835, 470, 40],
    [615, 345, 32],
    [160, 620, 34],
  ];
  for (const [fx, fy, fr] of flakes) {
    drawSnowflake(sCtx, fx, fy, fr, '#5BA4D6');
  }
  const rand = mulberry32(201);
  for (let i = 0; i < 42; i++) {
    sCtx.fillStyle = rand() > 0.4 ? '#9CCCEB' : '#C8E3F6';
    sCtx.beginPath();
    sCtx.arc(70 + rand() * 880, 70 + rand() * 840, 3.5 + rand() * 6, 0, Math.PI * 2);
    sCtx.fill();
  }
  applyPaperGrain(sCtx, w, h, 202, 0.04);
  drawPaperMargin(sCtx, w, h, 24);

  // Clean crisp white snowy base with delicate light blue snow curves & snowflakes
  const ground = createCanvas(w, h);
  const gCtx = ground.getContext('2d');
  gCtx.fillStyle = '#FCFBF8';
  gCtx.fillRect(0, 0, w, h);

  gCtx.strokeStyle = '#C9E1F2';
  gCtx.lineWidth = 4;
  gCtx.beginPath();
  gCtx.moveTo(40, 410);
  gCtx.bezierCurveTo(320, 350, 660, 460, w - 40, 390);
  gCtx.stroke();
  gCtx.beginPath();
  gCtx.moveTo(40, 720);
  gCtx.bezierCurveTo(360, 660, 680, 760, w - 40, 700);
  gCtx.stroke();

  drawSnowflake(gCtx, 185, 780, 36, '#70B0DC');
  drawSnowflake(gCtx, 830, 765, 40, '#70B0DC');
  drawSnowflake(gCtx, 512, 855, 28, '#95C6E6');

  applyPaperGrain(gCtx, w, h, 203, 0.04);
  drawPaperMargin(gCtx, w, h, 24);

  // Main Pop-Up fallback
  const mainCutout = createDieCutCanvas(
    1024,
    768,
    (ctx) => {
      drawBeagle(ctx, 336, 488, 1.72, { hat: 'tealBeanie', mood: 'happy' });
      drawBeagle(ctx, 690, 505, 1.68, { flipX: true, hat: 'redWinter', mood: 'blush', pose: 'sit' });
    },
    22
  );

  return {
    sky: toTexture(sky),
    ground: toTexture(ground),
    mainCutout: toTexture(mainCutout, { isCutout: true }),
    frontCutout: null,
  };
}

function createSpread3Assets() {
  const w = 1024;
  const h = 1024;

  // Top backdrop: Deep starry night sky + warm yellow crescent moon
  const sky = createCanvas(w, h);
  const sCtx = sky.getContext('2d');
  const grad = sCtx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#131629');
  grad.addColorStop(0.55, '#253563');
  grad.addColorStop(1, '#3D5388');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, w, h);

  // Twinkling hand-painted stars
  const rand = mulberry32(301);
  for (let i = 0; i < 110; i++) {
    const sx = 55 + rand() * 914;
    const sy = 55 + rand() * 860;
    const sr = 2 + rand() * 5.2;
    sCtx.fillStyle = rand() > 0.3 ? '#FFFDF2' : '#B9D4FF';
    sCtx.beginPath();
    sCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    sCtx.fill();
  }

  // A few crisp 4-point hand-drawn stars
  const drawSparkStar = (x, y, s) => {
    sCtx.fillStyle = '#FFF7C2';
    sCtx.beginPath();
    sCtx.moveTo(x, y - s);
    sCtx.quadraticCurveTo(x + s * 0.16, y - s * 0.16, x + s, y);
    sCtx.quadraticCurveTo(x + s * 0.16, y + s * 0.16, x, y + s);
    sCtx.quadraticCurveTo(x - s * 0.16, y + s * 0.16, x - s, y);
    sCtx.quadraticCurveTo(x - s * 0.16, y - s * 0.16, x, y - s);
    sCtx.closePath();
    sCtx.fill();
  };
  drawSparkStar(210, 210, 24);
  drawSparkStar(460, 170, 18);
  drawSparkStar(280, 440, 16);
  drawSparkStar(830, 450, 20);

  // Pure vector crescent moon on upper right (clean glow, zero mask disc seam!)
  sCtx.save();
  sCtx.translate(740, 245);
  const glow = sCtx.createRadialGradient(12, 8, 25, 0, 0, 175);
  glow.addColorStop(0, 'rgba(255, 236, 130, 0.36)');
  glow.addColorStop(1, 'rgba(255, 236, 130, 0)');
  sCtx.fillStyle = glow;
  sCtx.beginPath();
  sCtx.arc(0, 0, 175, 0, Math.PI * 2);
  sCtx.fill();

  const moonCanvas = createCanvas(220, 220);
  const mCtx = moonCanvas.getContext('2d');
  mCtx.fillStyle = '#FCE277';
  mCtx.beginPath();
  mCtx.arc(110, 110, 84, 0, Math.PI * 2);
  mCtx.fill();
  mCtx.globalCompositeOperation = 'destination-out';
  mCtx.beginPath();
  mCtx.arc(76, 92, 72, 0, Math.PI * 2);
  mCtx.fill();
  sCtx.drawImage(moonCanvas, -110, -110);
  sCtx.restore();

  applyPaperGrain(sCtx, w, h, 302, 0.032);
  drawPaperMargin(sCtx, w, h, 26);

  // Bottom ground: Rich emerald hilltop grass with gentle curves
  const ground = createCanvas(w, h);
  const gCtx = ground.getContext('2d');
  const gGrad = gCtx.createLinearGradient(0, 0, 0, h);
  gGrad.addColorStop(0, '#2A8761');
  gGrad.addColorStop(1, '#41A879');
  gCtx.fillStyle = gGrad;
  gCtx.fillRect(0, 0, w, h);

  // Hill shadow bands
  gCtx.fillStyle = 'rgba(22, 84, 58, 0.25)';
  gCtx.beginPath();
  gCtx.ellipse(240, 720, 420, 180, -0.1, 0, Math.PI * 2);
  gCtx.fill();

  // Tiny golden firefly specks & grass tufts
  const gRand = mulberry32(303);
  gCtx.strokeStyle = '#1F6B4B';
  gCtx.lineWidth = 4;
  for (let i = 0; i < 28; i++) {
    const gx = 90 + gRand() * 840;
    const gy = 110 + gRand() * 800;
    gCtx.beginPath();
    gCtx.moveTo(gx, gy);
    gCtx.lineTo(gx - 8, gy - 22);
    gCtx.moveTo(gx, gy);
    gCtx.lineTo(gx + 7, gy - 20);
    gCtx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    gCtx.fillStyle = 'rgba(255, 240, 150, 0.72)';
    gCtx.beginPath();
    gCtx.arc(100 + gRand() * 820, 100 + gRand() * 820, 4 + gRand() * 4, 0, Math.PI * 2);
    gCtx.fill();
  }

  applyPaperGrain(gCtx, w, h, 304);
  drawPaperMargin(gCtx, w, h, 26);

  // Main Pop-Up: Stargazing seated couple
  const mainCutout = createDieCutCanvas(
    1024,
    768,
    (ctx) => {
      drawStarryCouple(ctx, 512, 480, 1.85);
    },
    22
  );

  // Foreground accent: Grass blades & tiny glowing star
  const frontCutout = createDieCutCanvas(
    512,
    384,
    (ctx) => {
      ctx.fillStyle = '#36996E';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(150, 310);
      ctx.quadraticCurveTo(185, 210, 215, 265);
      ctx.quadraticCurveTo(256, 175, 290, 265);
      ctx.quadraticCurveTo(330, 215, 362, 310);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FCE277';
      ctx.beginPath();
      ctx.arc(256, 175, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    },
    18
  );

  return {
    sky: toTexture(sky),
    ground: toTexture(ground),
    mainCutout: toTexture(mainCutout, { isCutout: true }),
    frontCutout: null,
  };
}

function createSpread4Assets() {
  const w = 1024;
  const h = 1024;

  // Exact TikTok Spread 4 (step_11_shot_6): Clean light cyan sky + comic clouds (no green background hill)
  const sky = createCanvas(w, h);
  const sCtx = sky.getContext('2d');
  const grad = sCtx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#72C9DC');
  grad.addColorStop(1, '#BCEAF1');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, w, h);

  drawCloud(sCtx, 235, 225, 1.45);
  drawCloud(sCtx, 595, 175, 1.15);
  drawCloud(sCtx, 805, 345, 1.32);

  applyPaperGrain(sCtx, w, h, 401);
  drawPaperMargin(sCtx, w, h, 26);

  // Bottom ground: Warm sandy path bordered by teal grass/water banks
  const ground = createCanvas(w, h);
  const gCtx = ground.getContext('2d');
  gCtx.fillStyle = '#3DA79B';
  gCtx.fillRect(0, 0, w, h);

  gCtx.fillStyle = '#F5DA9F';
  gCtx.strokeStyle = '#D9B875';
  gCtx.lineWidth = 8;
  gCtx.beginPath();
  gCtx.moveTo(0, 300);
  gCtx.bezierCurveTo(320, 220, 680, 360, w, 250);
  gCtx.lineTo(w, 730);
  gCtx.bezierCurveTo(660, 810, 340, 680, 0, 760);
  gCtx.closePath();
  gCtx.fill();
  gCtx.stroke();

  const rand = mulberry32(402);
  for (let i = 0; i < 24; i++) {
    gCtx.fillStyle = rand() > 0.5 ? '#DFBE7E' : '#C8A564';
    gCtx.beginPath();
    gCtx.ellipse(90 + rand() * 840, 340 + rand() * 340, 7 + rand() * 8, 5 + rand() * 5, rand(), 0, Math.PI * 2);
    gCtx.fill();
  }

  applyPaperGrain(gCtx, w, h, 403);
  drawPaperMargin(gCtx, w, h, 26);

  const mainCutout = createDieCutCanvas(
    1024,
    768,
    (ctx) => {
      drawDinoBeagle(ctx, 315, 490, 1.62, { variant: 'red', flipX: false });
      drawDinoBeagle(ctx, 710, 490, 1.62, { variant: 'green', flipX: true });
    },
    22
  );

  return {
    sky: toTexture(sky),
    ground: toTexture(ground),
    mainCutout: toTexture(mainCutout, { isCutout: true }),
    frontCutout: null,
  };
}

function createSpread5Assets() {
  const w = 1024;
  const h = 1024;

  // Exact TikTok Spread 5 (step_66_shot_4): Plain white cardstock scattered with dainty pink hearts
  const sky = createCanvas(w, h);
  const sCtx = sky.getContext('2d');
  sCtx.fillStyle = '#FCFBF8';
  sCtx.fillRect(0, 0, w, h);

  const hearts = [
    [185, 225, 24, '#F48FB1', -0.25],
    [820, 245, 26, '#F06292', 0.22],
    [455, 165, 20, '#F48FB1', 0.14],
    [170, 500, 22, '#F06292', 0.15],
    [845, 515, 24, '#F48FB1', -0.2],
    [335, 360, 18, '#F8A5C2', 0.12],
    [700, 385, 20, '#F48FB1', -0.15],
    [235, 740, 22, '#F48FB1', -0.12],
    [790, 730, 20, '#F06292', 0.2],
  ];
  for (const [hx, hy, hs, hc, rot] of hearts) {
    sCtx.save();
    sCtx.translate(hx, hy);
    sCtx.rotate(rot);
    drawHeart(sCtx, 0, 0, hs, hc, null, 0);
    sCtx.restore();
  }

  applyPaperGrain(sCtx, w, h, 501, 0.04);
  drawPaperMargin(sCtx, w, h, 24);

  // Clean white lower cardstock with scattered small pink hearts (rose stands as 3D pop-up in bottom-right!)
  const ground = createCanvas(w, h);
  const gCtx = ground.getContext('2d');
  gCtx.fillStyle = '#FCFBF8';
  gCtx.fillRect(0, 0, w, h);

  const rand = mulberry32(502);
  for (let i = 0; i < 14; i++) {
    const hx = 115 + rand() * 790;
    const hy = 125 + rand() * 760;
    gCtx.save();
    gCtx.translate(hx, hy);
    gCtx.rotate((rand() - 0.5) * 0.7);
    drawHeart(gCtx, 0, 0, 16 + rand() * 10, rand() > 0.45 ? '#F48FB1' : '#F06292', null, 0);
    gCtx.restore();
  }

  applyPaperGrain(gCtx, w, h, 503, 0.04);
  drawPaperMargin(gCtx, w, h, 24);

  const mainCutout = createDieCutCanvas(
    1024,
    768,
    (ctx) => {
      drawBeagle(ctx, 345, 488, 1.68, { holdingHeart: true, mood: 'happy' });
      drawBeagle(ctx, 684, 488, 1.68, { flipX: true, hat: 'pinkBow', mood: 'love' });
    },
    22
  );

  // Exact TikTok bottom-right corner pop-up red/pink flower cutout (step_66_shot_4)!
  const frontCutout = createDieCutCanvas(
    384,
    384,
    (ctx) => {
      drawRose(ctx, 192, 180, 2.35);
    },
    18
  );

  return {
    sky: toTexture(sky),
    ground: toTexture(ground),
    mainCutout: toTexture(mainCutout, { isCutout: true }),
    frontCutout: toTexture(frontCutout, { isCutout: true }),
    frontPos: { x: 0.68, z: 1.56, w: 0.48, h: 0.48 },
  };
}

function createSpread6Assets() {
  const w = 1024;
  const h = 1024;

  // Exact TikTok Spread 6 (step_103_shot_2): Light blue sky + clouds + yellow school bus facing LEFT with 4 tiny Woodstocks!
  const sky = createCanvas(w, h);
  const sCtx = sky.getContext('2d');
  const grad = sCtx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#9AD3EE');
  grad.addColorStop(1, '#D5EEFA');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, w, h);

  drawCloud(sCtx, 250, 205, 1.3);
  drawCloud(sCtx, 690, 265, 1.15);

  // Soft horizon road-curb strip along bottom of sky backdrop
  sCtx.fillStyle = '#A7BDC9';
  sCtx.fillRect(0, 865, w, 160);

  // Yellow Peanuts school bus on right side facing LEFT with 4 tiny yellow Woodstocks peeking out windows!
  sCtx.save();
  sCtx.translate(710, 745);
  sCtx.strokeStyle = INK;
  sCtx.lineWidth = 6.5;
  sCtx.lineJoin = 'round';
  sCtx.lineCap = 'round';

  // Main bus body
  sCtx.fillStyle = '#F7CA3E';
  sCtx.beginPath();
  sCtx.roundRect(-210, -135, 465, 225, 24);
  sCtx.fill();
  sCtx.stroke();

  // Bus front hood facing LEFT
  sCtx.beginPath();
  sCtx.roundRect(-288, -32, 92, 122, 18);
  sCtx.fill();
  sCtx.stroke();

  // Red front bumper / taillight accent
  sCtx.fillStyle = '#DE3B48';
  sCtx.fillRect(-296, 54, 24, 22);
  sCtx.strokeRect(-296, 54, 24, 22);

  // Black horizontal school-bus stripe
  sCtx.fillStyle = '#2B2421';
  sCtx.fillRect(-208, 12, 460, 20);

  // 4 windows with 4 tiny yellow Woodstocks peeking out!
  for (let i = 0; i < 4; i++) {
    const wx = -176 + i * 102;
    sCtx.fillStyle = '#DEF2FB';
    sCtx.beginPath();
    sCtx.roundRect(wx, -102, 76, 84, 10);
    sCtx.fill();
    sCtx.stroke();

    // Cute tiny yellow Woodstock silhouette inside each window
    sCtx.save();
    sCtx.beginPath();
    sCtx.roundRect(wx + 3, -99, 70, 78, 8);
    sCtx.clip();
    drawYellowBird(sCtx, wx + 40, -48, 0.88);
    sCtx.restore();
  }

  // Bus black tires
  const drawTire = (tx) => {
    sCtx.fillStyle = '#2B2B2F';
    sCtx.beginPath();
    sCtx.arc(tx, 94, 48, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.stroke();
    sCtx.fillStyle = '#E0E4E8';
    sCtx.beginPath();
    sCtx.arc(tx, 94, 20, 0, Math.PI * 2);
    sCtx.fill();
  };
  drawTire(-155);
  drawTire(125);
  sCtx.restore();

  applyPaperGrain(sCtx, w, h, 601, 0.04);
  drawPaperMargin(sCtx, w, h, 26);

  // Exact TikTok Spread 6 bottom road (step_103_shot_2): Pure medium grey asphalt + bold white dashed lane stripes
  const ground = createCanvas(w, h);
  const gCtx = ground.getContext('2d');
  gCtx.fillStyle = '#848A92';
  gCtx.fillRect(0, 0, w, h);

  // Subtle asphalt tone gradient
  const rGrad = gCtx.createLinearGradient(0, 0, 0, h);
  rGrad.addColorStop(0, '#787E86');
  rGrad.addColorStop(1, '#9399A1');
  gCtx.fillStyle = rGrad;
  gCtx.fillRect(0, 0, w, h);

  // Crisp bold white dashed road lines
  gCtx.fillStyle = '#FCFBF8';
  for (let rx = 70; rx < w - 60; rx += 205) {
    gCtx.beginPath();
    gCtx.roundRect(rx, 468, 128, 42, 8);
    gCtx.fill();
  }

  applyPaperGrain(gCtx, w, h, 602, 0.045);
  drawPaperMargin(gCtx, w, h, 28);

  const mainCutout = createDieCutCanvas(
    1024,
    768,
    (ctx) => {
      drawScooterCouple(ctx, 540, 495, 1.56);
    },
    22
  );

  return {
    sky: toTexture(sky),
    ground: toTexture(ground),
    mainCutout: toTexture(mainCutout, { isCutout: true }),
    frontCutout: null,
  };
}

function createConfessionAssets(config) {
  const w = 1024;
  const h = 1024;

  // Exact TikTok Final Spread (step_103_shot_3 & step_87):
  // Plain white cardstock with neat handwritten black marker split across top & bottom pages!
  const topCard = createCanvas(w, h);
  const tCtx = topCard.getContext('2d');
  tCtx.fillStyle = '#FCFBF8';
  tCtx.fillRect(0, 0, w, h);
  applyPaperGrain(tCtx, w, h, 701, 0.045);

  tCtx.textAlign = 'center';
  if (config.recipientName) {
    tCtx.fillStyle = '#6E5B54';
    tCtx.font = '600 44px "Patrick Hand", cursive';
    tCtx.fillText(`for ${config.recipientName},`, w * 0.5, 290);
  }

  // Split "Will you be my Girlfriend?" cleanly across top & bottom just like "May I be...." / "Your Boyfriend?" in step_87!
  const words = config.confessionEnglish.trim().split(/\s+/);
  let topLine = 'Will you be....';
  let bottomLine1 = 'my';
  let bottomLine2 = 'Girlfriend?';
  if (words.length >= 4 && config.confessionEnglish !== 'Will you be my Girlfriend?') {
    const split = Math.min(3, Math.ceil(words.length / 2));
    topLine = words.slice(0, split).join(' ') + '....';
    const rest = words.slice(split);
    bottomLine1 = rest.length > 1 ? rest[0] : '';
    bottomLine2 = rest.length > 1 ? rest.slice(1).join(' ') : rest.join(' ');
  } else if (words.length < 4) {
    topLine = config.confessionEnglish;
    bottomLine1 = '';
    bottomLine2 = '';
  }

  tCtx.fillStyle = '#26211F';
  tCtx.font = '700 108px "Patrick Hand", "Comic Sans MS", cursive';
  tCtx.fillText(topLine, w * 0.5, 535);

  // Bottom white cardstock page: "my / Girlfriend?" + "Mau gak jadi pacarku?"
  const baseCard = createCanvas(w, h);
  const bCtx = baseCard.getContext('2d');
  bCtx.fillStyle = '#FCFBF8';
  bCtx.fillRect(0, 0, w, h);
  applyPaperGrain(bCtx, w, h, 702, 0.045);

  bCtx.textAlign = 'center';
  bCtx.fillStyle = '#26211F';
  if (bottomLine1) {
    bCtx.font = '700 96px "Patrick Hand", "Comic Sans MS", cursive';
    bCtx.fillText(bottomLine1, w * 0.5, 420);
  }
  if (bottomLine2) {
    bCtx.font = '700 116px "Patrick Hand", "Comic Sans MS", cursive';
    bCtx.fillText(bottomLine2, w * 0.5, 555);
  }

  // Tender Indonesian subtitle matching user's preference
  bCtx.fillStyle = '#C93242';
  bCtx.font = '700 50px "Patrick Hand", "Comic Sans MS", cursive';
  bCtx.fillText(config.confessionIndonesian, w * 0.5, 650);

  if (config.senderName) {
    bCtx.fillStyle = '#7A635A';
    bCtx.font = '600 38px "Patrick Hand", cursive';
    bCtx.fillText(`- ${config.senderName}`, w * 0.5, 725);
  }

  // Exact TikTok center-crease hand-drawn white Flork/stick-figure pop-up with outstretched hugging arms (step_87)!
  const florkCutout = createDieCutCanvas(
    640,
    420,
    (ctx) => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#332F2D';
      ctx.lineWidth = 7.5;

      // White paper body + outstretched arms silhouette
      ctx.fillStyle = '#FCFBF8';

      // Left outstretched arm (angled slightly up-left just like step_87)
      ctx.beginPath();
      ctx.moveTo(246, 268);
      ctx.lineTo(106, 178);
      ctx.lineTo(132, 146);
      ctx.lineTo(260, 224);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right outstretched arm (angled out-right just like step_87)
      ctx.beginPath();
      ctx.moveTo(392, 268);
      ctx.lineTo(532, 206);
      ctx.lineTo(514, 170);
      ctx.lineTo(380, 226);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Plump rounded Flork head & torso popping out of fold
      ctx.beginPath();
      ctx.moveTo(248, 368);
      ctx.bezierCurveTo(234, 240, 224, 118, 320, 114);
      ctx.bezierCurveTo(418, 112, 408, 240, 392, 368);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Two cute simple black dot eyes + wide happy hand-drawn smile!
      ctx.fillStyle = '#2B2725';
      ctx.beginPath();
      ctx.arc(296, 186, 6.5, 0, Math.PI * 2);
      ctx.arc(348, 182, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#2B2725';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(286, 214);
      ctx.quadraticCurveTo(324, 246, 362, 212);
      ctx.stroke();
    },
    14
  );

  // Back of book exterior
  const outerBack = createCanvas(w, h);
  const obCtx = outerBack.getContext('2d');
  obCtx.fillStyle = '#F7F1E7';
  obCtx.fillRect(0, 0, w, h);
  applyPaperGrain(obCtx, w, h, 703, 0.05);

  return {
    topCard: toTexture(topCard),
    baseCard: toTexture(baseCard),
    miniCutout: toTexture(florkCutout, { isCutout: true }),
    outerBack: toTexture(outerBack),
  };
}

/**
 * Builds the complete 1:1 TikTok-faithful textures for Cover, all 7 Pop-Up Spreads, and Confession Page.
 */
export async function buildAllBookTextures(config) {
  const [
    cutout1,
    callingBelle,
    callingSnoopy,
    cutout2,
    cutout3,
    cutout4,
    cutout5,
    cutout6,
  ] = await Promise.all([
    loadArtImage('./art/spread1_cutout.png'),
    loadArtImage('./art/spread_calling_belle.png'),
    loadArtImage('./art/spread_calling_snoopy.png'),
    loadArtImage('./art/spread2_cutout.png'),
    loadArtImage('./art/spread3_cutout.png'),
    loadArtImage('./art/spread4_cutout.png'),
    loadArtImage('./art/spread5_cutout.png'),
    loadArtImage('./art/spread6_cutout.png'),
  ]);

  const spreads = [
    createSpread1Assets(),
    createSpreadCallingAssets(config),
    createSpread2Assets(),
    createSpread3Assets(),
    createSpread4Assets(),
    createSpread5Assets(),
    createSpread6Assets(),
  ];

  if (cutout1) {
    spreads[0].mainCutout.dispose();
    spreads[0].mainCutout = imageToCutoutTexture(cutout1, 1024, 768);
  }
  if (callingBelle) {
    spreads[1].mainCutout.dispose();
    spreads[1].mainCutout = imageToCutoutTexture(callingBelle, 512, 512);
  }
  if (callingSnoopy) {
    spreads[1].frontCutout.dispose();
    spreads[1].frontCutout = imageToCutoutTexture(callingSnoopy, 640, 640);
  }

  const remaining = [cutout2, cutout3, cutout4, cutout5, cutout6];
  remaining.forEach((img, idx) => {
    if (img) {
      spreads[idx + 2].mainCutout.dispose();
      spreads[idx + 2].mainCutout = imageToCutoutTexture(img, 1024, 768);
    }
  });

  return {
    frontCover: createFrontCoverTexture(config),
    spreads,
    confession: createConfessionAssets(config),
  };
}
