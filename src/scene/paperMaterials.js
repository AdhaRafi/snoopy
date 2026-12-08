import * as THREE from 'three';

function hash2D(ix, iy, seed) {
  let n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function tileableValueNoise(x, y, period, seed) {
  const gx = x * period;
  const gy = y * period;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const ix0 = ((x0 % period) + period) % period;
  const iy0 = ((y0 % period) + period) % period;
  const ix1 = (ix0 + 1) % period;
  const iy1 = (iy0 + 1) % period;

  const v00 = hash2D(ix0, iy0, seed);
  const v10 = hash2D(ix1, iy0, seed);
  const v01 = hash2D(ix0, iy1, seed);
  const v11 = hash2D(ix1, iy1, seed);

  const nx0 = v00 + (v10 - v00) * sx;
  const nx1 = v01 + (v11 - v01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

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

/**
 * Generates tileable tangent-space normal + roughness maps for 250gsm cold-press
 * cotton cardstock, fibrous cut edges, and a warm wooden craft desk surface.
 */
export function createPaperPBRMaps() {
  const size = 256;
  const height = new Float32Array(size * size);

  // 1. Multi-octave cold-press cotton paper heightfield (smooth undulations + fine tooth)
  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const macro = tileableValueNoise(nx, ny, 8, 11) * 0.34;
      const tooth = tileableValueNoise(nx, ny, 28, 29) * 0.36;
      const pulp = tileableValueNoise(nx, ny, 64, 53) * 0.22;
      const micro = hash2D(x, y, 97) * 0.08;
      height[y * size + x] = macro + tooth + pulp + micro;
    }
  }

  // Stamp short organic cotton paper fibers into the heightfield (wrapping cleanly at borders)
  const rand = mulberry32(4219);
  for (let i = 0; i < 420; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const angle = rand() * Math.PI * 2;
    const len = 4 + rand() * 11;
    const delta = rand() > 0.45 ? 0.085 : -0.06;
    const steps = Math.ceil(len);
    for (let s = 0; s <= steps; s++) {
      const px = ((Math.round(sx + Math.cos(angle) * s) % size) + size) % size;
      const py = ((Math.round(sy + Math.sin(angle) * s) % size) + size) % size;
      height[py * size + px] = Math.min(1, Math.max(0, height[py * size + px] + delta));
    }
  }

  // 2. Convert heightfield -> Sobel tangent-space Normal Map + Matte Roughness Map
  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const normCtx = normCanvas.getContext('2d');
  const normImg = normCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d');
  const roughImg = roughCtx.createImageData(size, size);

  const strength = 1.15;
  const sampleH = (x, y) => height[(((y % size) + size) % size) * size + (((x % size) + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      normImg.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normImg.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      normImg.data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      normImg.data[idx + 3] = 255;

      // Uncoated cotton cardstock: valleys slightly rougher (0.97), fiber peaks slightly softer (0.84)
      const hVal = sampleH(x, y);
      const roughByte = Math.round((0.97 - hVal * 0.13) * 255);
      roughImg.data[idx] = roughByte;
      roughImg.data[idx + 1] = roughByte;
      roughImg.data[idx + 2] = roughByte;
      roughImg.data[idx + 3] = 255;
    }
  }
  normCtx.putImageData(normImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const paperNormalMap = new THREE.CanvasTexture(normCanvas);
  paperNormalMap.wrapS = THREE.RepeatWrapping;
  paperNormalMap.wrapT = THREE.RepeatWrapping;
  paperNormalMap.repeat.set(5.6, 5.6);
  paperNormalMap.anisotropy = 4;

  const paperRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  paperRoughnessMap.wrapS = THREE.RepeatWrapping;
  paperRoughnessMap.wrapT = THREE.RepeatWrapping;
  paperRoughnessMap.repeat.set(5.6, 5.6);
  paperRoughnessMap.anisotropy = 4;

  // 3. Soft warm natural oak/birch craft desk texture with radial fade into backdrop
  const deskSize = 512;
  const deskCanvas = document.createElement('canvas');
  deskCanvas.width = deskSize;
  deskCanvas.height = deskSize;
  const dCtx = deskCanvas.getContext('2d');

  // Warm matte tabletop base matching cozy wood desk in reference video
  dCtx.fillStyle = '#EFE3D3';
  dCtx.fillRect(0, 0, deskSize, deskSize);

  // Subtle horizontal natural wood grain streaks
  const woodRand = mulberry32(7731);
  for (let i = 0; i < 190; i++) {
    const y = woodRand() * deskSize;
    const h = 1.2 + woodRand() * 4.5;
    const dark = woodRand() > 0.35;
    dCtx.fillStyle = dark
      ? `rgba(166, 134, 102, ${0.03 + woodRand() * 0.045})`
      : `rgba(255, 248, 238, ${0.04 + woodRand() * 0.05})`;
    dCtx.beginPath();
    dCtx.moveTo(0, y);
    const wave = (woodRand() - 0.5) * 14;
    dCtx.bezierCurveTo(deskSize * 0.33, y + wave, deskSize * 0.66, y - wave, deskSize, y + wave * 0.4);
    dCtx.lineTo(deskSize, y + h + wave * 0.4);
    dCtx.lineTo(0, y + h);
    dCtx.closePath();
    dCtx.fill();
  }

  // Delicate matte tabletop grain speckles
  for (let i = 0; i < 900; i++) {
    const x = woodRand() * deskSize;
    const y = woodRand() * deskSize;
    dCtx.fillStyle = woodRand() > 0.5 ? 'rgba(130, 98, 70, 0.035)' : 'rgba(255, 250, 242, 0.04)';
    dCtx.fillRect(x, y, 2 + woodRand() * 6, 1);
  }

  // Smooth circular alpha feather so desk blends seamlessly into the warm radial stage
  dCtx.globalCompositeOperation = 'destination-in';
  const maskGrad = dCtx.createRadialGradient(
    deskSize * 0.5,
    deskSize * 0.5,
    deskSize * 0.14,
    deskSize * 0.5,
    deskSize * 0.5,
    deskSize * 0.5
  );
  maskGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  maskGrad.addColorStop(0.58, 'rgba(255, 255, 255, 0.65)');
  maskGrad.addColorStop(0.84, 'rgba(255, 255, 255, 0.18)');
  maskGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  dCtx.fillStyle = maskGrad;
  dCtx.fillRect(0, 0, deskSize, deskSize);

  const deskColorMap = new THREE.CanvasTexture(deskCanvas);
  deskColorMap.colorSpace = THREE.SRGBColorSpace;
  deskColorMap.anisotropy = 4;

  return {
    paperNormalMap,
    paperRoughnessMap,
    deskColorMap,
    dispose() {
      paperNormalMap.dispose();
      paperRoughnessMap.dispose();
      deskColorMap.dispose();
    },
  };
}
