import * as THREE from 'three';

/**
 * Computes the subtle organic Y elevation of a thick handmade 250gsm cardstock sheet
 * at normalized width u in [-1, 1] and normalized depth v in [0, 1] (v=0 spine, v=1 outer edge).
 *
 * Invariants:
 * - Strictly 0 at the spine crease (v = 0) so page hinges align cleanly with the binding.
 * - Bounded gently so neighboring stacked leaves (STEP_Y = 0.032) never intersect.
 */
export function sampleLeafSurfaceY(u, v, { camber = 0.022, edgeCurl = 0.008, leafSeed = 0 } = {}) {
  const clampedV = Math.max(0, Math.min(1, v));
  const clampedU = Math.max(-1, Math.min(1, u));

  // Natural gentle arch of thick folded craft cardstock rising softly from spine crease
  const spineRise = Math.sin(clampedV * Math.PI) * camber;
  // Subtle relaxed curl along the open outer corners
  const cornerDrop = -edgeCurl * clampedU * clampedU * clampedV * clampedV;
  // Very faint per-page organic handmade wave (zero at spine, max ±0.0025)
  const wave =
    Math.sin(clampedU * 2.4 + leafSeed * 1.9) * Math.sin(clampedV * Math.PI) * 0.0024;

  return spineRise + cornerDrop + wave;
}

/**
 * Builds a realistic curved cardstock leaf geometry preserving Three.js BoxGeometry's
 * 6 material groups (+X, -X, +Y top, -Y bottom, +Z front, -Z spine) and exact UV layout,
 * upgraded with:
 * - Natural folded paper camber & subtle handmade edge wave
 * - Gently rounded craft-cut outer corners & softened cardstock rim bevel
 * - Vertex-baked warm spine gutter ambient occlusion & subtle edge paper depth
 */
export function createCurvedLeafGeometry({
  width,
  thickness,
  depth,
  segX = 20,
  segZ = 20,
  camber = 0.022,
  edgeCurl = 0.008,
  cornerRadius = 0.045,
  leafSeed = 0,
}) {
  const geom = new THREE.BoxGeometry(width, thickness, depth, segX, 1, segZ);
  // Shift forward so z = 0 is the spine hinge and z = depth is the front edge
  geom.translate(0, 0, depth * 0.5);

  const pos = geom.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  const halfW = width * 0.5;
  const halfT = thickness * 0.5;
  const innerX = halfW - cornerRadius;
  const innerZMax = depth - cornerRadius;

  for (let i = 0; i < count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const u = x / halfW; // -1..1
    const v = z / depth; // 0..1

    // 1. Softly round the two front outer paper corners (at z near depth) like handled cardstock
    const ax = Math.abs(x);
    if (ax > innerX && z > innerZMax) {
      const dx = ax - innerX;
      const dz = z - innerZMax;
      const dist = Math.hypot(dx, dz);
      if (dist > cornerRadius) {
        const scale = cornerRadius / dist;
        x = Math.sign(x) * (innerX + dx * scale);
        z = innerZMax + dz * scale;
      }
    }

    // 2. Subtle cardstock thickness bevel right along the outer rim & folded spine crease
    const rimDist = Math.max(Math.abs(u), Math.max(0, (v - 0.5) * 2));
    const outerPinch = rimDist > 0.92 ? 1 - ((rimDist - 0.92) / 0.08) * 0.14 : 1;
    const spinePinch = v < 0.06 ? 0.88 + (v / 0.06) * 0.12 : 1;
    const localY = (y / halfT) * halfT * outerPinch * spinePinch;

    // 3. Apply realistic folded-paper surface elevation
    const curveY = sampleLeafSurfaceY(x / halfW, z / depth, { camber, edgeCurl, leafSeed });
    pos.setXYZ(i, x, localY + curveY, z);

    // 4. Vertex-baked warm Ambient Occlusion:
    //    - Soft folded-gutter shadow right along the spine crease (v = 0..0.24)
    //    - Imperceptible handmade edge warmth so white-on-white sheets read crisply
    const creaseT = Math.min(1, v / 0.24);
    const smoothCrease = creaseT * creaseT * (3 - 2 * creaseT);
    const gutterAO = 0.85 + 0.15 * smoothCrease;
    const edgeShade = 1 - Math.max(0, rimDist - 0.85) * 0.18;

    // Warm paper AO tint (slightly cooler/darker only deep inside the fold)
    const r = Math.min(1, gutterAO * edgeShade + (1 - gutterAO) * 0.04);
    const g = Math.min(1, gutterAO * edgeShade);
    const b = Math.min(1, gutterAO * edgeShade - (1 - gutterAO) * 0.05);

    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a smoothly rounded craft-paper spine cap seated strictly behind the
 * stepped page hinges so open leaves leaning past 90° never intersect it.
 */
export function createCurvedSpineGeometry(width, height, radius = 0.09) {
  const halfH = height * 0.5;
  const shape = new THREE.Shape();
  // Clean D-shaped curved binding back (x_s <= 0 -> stays strictly in -Z behind all hinges)
  shape.moveTo(0, -halfH);
  shape.absarc(0, 0, halfH, -Math.PI * 0.5, Math.PI * 0.5, true);
  shape.lineTo(0, halfH);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 14,
  });
  // Orient extrusion along X axis centered at x = 0, curved back facing -Z
  geom.translate(0, 0, -width * 0.5);
  geom.rotateY(-Math.PI * 0.5);
  geom.scale(1, 1, radius / Math.max(0.05, halfH));
  geom.computeVertexNormals();
  return geom;
}
