import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  LEAF_COUNT,
  TOTAL_STATES,
  clamp,
  clampPageState,
  computePopupFold,
  getLeafTargetAngle,
  getSpreadOpenness,
} from './bookMath.js';
import { createPaperPBRMaps } from './paperMaterials.js';
import {
  createCurvedLeafGeometry,
  createCurvedSpineGeometry,
  sampleLeafSurfaceY,
} from './paperGeometry.js';

const BOOK_W = 2.4;
const BOOK_D = 2.4;
const LEAF_T = 0.024;
const STEP_Y = 0.032;
const STEP_Z = 0.02;
const BASE_LEAF_OPTS = { camber: 0.012, edgeCurl: 0.004, leafSeed: 99 };
const leafCurveOpts = (index) => ({ camber: 0.022, edgeCurl: 0.008, leafSeed: index + 1 });

function createHeartGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.25);
  shape.bezierCurveTo(0, 0.55, -0.5, 0.55, -0.5, 0.15);
  shape.bezierCurveTo(-0.5, -0.18, -0.12, -0.4, 0, -0.58);
  shape.bezierCurveTo(0.12, -0.4, 0.5, -0.18, 0.5, 0.15);
  shape.bezierCurveTo(0.5, 0.55, 0, 0.55, 0, 0.25);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geom.center();
  return geom;
}

function createAlphaMaskTexture(sourceTexture) {
  const img = sourceTexture.image;
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 64, 12, 128, 64, 118);
  grad.addColorStop(0, 'rgba(55, 36, 26, 0.36)');
  grad.addColorStop(0.55, 'rgba(55, 36, 26, 0.14)');
  grad.addColorStop(1, 'rgba(55, 36, 26, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class BookScene {
  constructor(container, config, textures, { onStateChange, onBookTap } = {}) {
    this.container = container;
    this.config = config;
    this.textures = textures;
    this.onStateChange = onStateChange || (() => {});
    this.onBookTap = onBookTap || (() => {});

    this.currentState = 0;
    this.leafAngles = new Array(LEAF_COUNT).fill(0);
    this.leafVelocities = new Array(LEAF_COUNT).fill(0);

    // Gentle orbit inspection offsets driven by pointer/touch drag (cover starts centered cleanly)
    this.targetYaw = 0.0;
    this.targetPitch = 0.0;
    this.yaw = 0.0;
    this.pitch = 0.0;

    // Smoothed camera pose targets (change gently between cover, open spreads, and confession)
    this.camPos = new THREE.Vector3(0, 3.6, 4.8);
    this.camTarget = new THREE.Vector3(0, 0.25, 1.1);

    this.disposables = [];
    this.confetti = [];
    this.rafId = null;
    this.lastTime = performance.now();
    this.elapsed = 0;

    this._initRenderer();
    this._initScene();
    this._initLights();
    this._buildBook();
    this._bindEvents();
    this._handleResize();

    this._animate = this._animate.bind(this);
    this.rafId = requestAnimationFrame(this._animate);
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.07;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    this.container.appendChild(canvas);
  }

  _initScene() {
    this.scene = new THREE.Scene();

    // Soft studio room IBL so curved paper fibers, bevels & cardstock sheen react physically
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.045);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.pbrMaps = createPaperPBRMaps();

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
    this.camera.position.copy(this.camPos);

    // Book root group centered at origin so orbit inspection feels balanced
    this.bookPivot = new THREE.Group();
    this.scene.add(this.bookPivot);

    // Cozy warm wooden craft desk surface beneath the booklet (fades smoothly into backdrop)
    const deskY = -STEP_Y - LEAF_T * 0.56;
    const deskGeo = new THREE.PlaneGeometry(11.5, 11.5);
    const deskMat = new THREE.MeshStandardMaterial({
      map: this.pbrMaps.deskColorMap,
      roughnessMap: this.pbrMaps.paperRoughnessMap,
      roughness: 0.93,
      metalness: 0.0,
      transparent: true,
      depthWrite: false,
      envMapIntensity: 0.3,
    });
    const deskMesh = new THREE.Mesh(deskGeo, deskMat);
    deskMesh.rotation.x = -Math.PI / 2;
    deskMesh.position.set(0, deskY - 0.004, 1.05);
    deskMesh.receiveShadow = true;
    this.bookPivot.add(deskMesh);

    // Soft grounded desk shadow catcher right underneath the handmade booklet
    const shadowGeo = new THREE.PlaneGeometry(12, 12);
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.15, color: 0x452d20 });
    const deskShadow = new THREE.Mesh(shadowGeo, shadowMat);
    deskShadow.rotation.x = -Math.PI / 2;
    deskShadow.position.set(0, deskY, 1.15);
    deskShadow.receiveShadow = true;
    this.bookPivot.add(deskShadow);
    this.disposables.push(deskGeo, deskMat, shadowGeo, shadowMat);
  }

  _initLights() {
    // Warm sunlit tabletop bounce + soft daylight overhead
    const hemi = new THREE.HemisphereLight(0xfffaf2, 0xcba98c, 0.92);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff3e2, 1.38);
    key.position.set(2.9, 6.4, 4.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 4.2;
    key.shadow.camera.near = 1.5;
    key.shadow.camera.far = 16;
    const d = 3.2;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.00045;
    key.shadow.normalBias = 0.018;
    this.scene.add(key);

    // Gentle cool window rim light so curved cardstock edges & die-cut thickness pop crisply
    const rim = new THREE.DirectionalLight(0xdcebff, 0.42);
    rim.position.set(-3.4, 3.1, -2.5);
    this.scene.add(rim);
  }

  _makePaperMaterial(texture, fallbackColor = 0xfaf6ef) {
    const mat = new THREE.MeshPhysicalMaterial({
      map: texture || null,
      color: texture ? 0xffffff : fallbackColor,
      normalMap: this.pbrMaps.paperNormalMap,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughnessMap: this.pbrMaps.paperRoughnessMap,
      roughness: 0.94,
      metalness: 0.0,
      sheen: 0.28,
      sheenRoughness: 0.86,
      sheenColor: new THREE.Color('#fff6ea'),
      envMapIntensity: 0.46,
      vertexColors: true,
    });
    this.disposables.push(mat);
    return mat;
  }

  _makeEdgeMaterial(hexColor, { useVertexColors = true } = {}) {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(hexColor),
      normalMap: this.pbrMaps.paperNormalMap,
      normalScale: new THREE.Vector2(0.32, 0.18),
      roughnessMap: this.pbrMaps.paperRoughnessMap,
      roughness: 0.95,
      metalness: 0.0,
      sheen: 0.2,
      sheenRoughness: 0.9,
      sheenColor: new THREE.Color('#fff4e6'),
      envMapIntensity: 0.4,
      vertexColors: useVertexColors,
    });
    this.disposables.push(mat);
    return mat;
  }

  /**
   * Builds a multi-layer V-fold paper cutout assembly mounted onto a curved lower leaf.
   */
  _createPopupAssembly({
    mainTexture,
    frontTexture = null,
    frontPos = null,
    mainX = 0,
    mainWidth = 2.02,
    mainHeight = 1.5,
    mainZ = 0.68,
    frontZ = 1.32,
    uprightTilt = -0.06,
    groundSink = 0.16,
    tabXs = [-0.3, 0.3],
    surfaceOpts = BASE_LEAF_OPTS,
  }) {
    const root = new THREE.Group();
    root.position.set(0, LEAF_T * 0.5 + 0.002, 0);

    const surfaceY = (x, z) => sampleLeafSurfaceY(x / (BOOK_W * 0.5), z / BOOK_D, surfaceOpts);
    const mainBaseY = surfaceY(mainX, mainZ);

    // Soft painted contact shadow hugging the curved page beneath the cutout
    const shadowGeo = new THREE.PlaneGeometry(mainWidth * 0.88, 0.44);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(mainX, mainBaseY + 0.003, mainZ + 0.02);
    root.add(contactShadow);
    this.disposables.push(shadowGeo, shadowMat);

    // Main die-cut paper standee group hinged along bottom crease at mainZ
    const mainPivot = new THREE.Group();
    mainPivot.position.set(mainX, mainBaseY + 0.002, mainZ);
    root.add(mainPivot);

    // Sink transparent bottom canvas padding below hinge so die-cut feet kiss the curved page!
    const cutoutGeo = new THREE.PlaneGeometry(mainWidth, mainHeight);
    cutoutGeo.translate(0, mainHeight * 0.5 - groundSink, 0);
    this.disposables.push(cutoutGeo);

    const frontMat = new THREE.MeshPhysicalMaterial({
      map: mainTexture,
      normalMap: this.pbrMaps.paperNormalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughnessMap: this.pbrMaps.paperRoughnessMap,
      roughness: 0.93,
      metalness: 0.0,
      sheen: 0.22,
      sheenRoughness: 0.86,
      sheenColor: new THREE.Color('#fff6ea'),
      envMapIntensity: 0.42,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.FrontSide,
    });
    const frontMesh = new THREE.Mesh(cutoutGeo, frontMat);
    frontMesh.castShadow = true;
    frontMesh.receiveShadow = true;
    mainPivot.add(frontMesh);

    // Layered thick cotton cardstock core + matte warm-white backing (visible paper edge from side angles)
    const backAlphaMask = createAlphaMaskTexture(mainTexture);
    const coreMat = new THREE.MeshStandardMaterial({
      alphaMap: backAlphaMask,
      color: 0xeae1d3,
      transparent: true,
      alphaTest: 0.35,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    for (const zSlice of [-0.0045, -0.009]) {
      const sliceMesh = new THREE.Mesh(cutoutGeo, coreMat);
      sliceMesh.position.z = zSlice;
      mainPivot.add(sliceMesh);
    }

    const backMat = new THREE.MeshPhysicalMaterial({
      alphaMap: backAlphaMask,
      normalMap: this.pbrMaps.paperNormalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: this.pbrMaps.paperRoughnessMap,
      color: 0xf4ede2,
      transparent: true,
      alphaTest: 0.35,
      roughness: 0.95,
      metalness: 0.0,
      sheen: 0.22,
      sheenRoughness: 0.9,
      side: THREE.BackSide,
    });
    const backMesh = new THREE.Mesh(cutoutGeo, backMat);
    backMesh.position.z = -0.0135;
    mainPivot.add(backMesh);
    this.disposables.push(frontMat, coreMat, backMat, backAlphaMask);

    // Sleek tucked folded white paper V-tabs aligned strictly behind solid cutout areas
    const tabGeo = new THREE.PlaneGeometry(0.11, 0.26);
    tabGeo.translate(0, 0.13, 0);
    const tabMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4eee4,
      normalMap: this.pbrMaps.paperNormalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: this.pbrMaps.paperRoughnessMap,
      roughness: 0.95,
      sheen: 0.2,
      side: THREE.DoubleSide,
    });
    this.disposables.push(tabGeo, tabMat);

    const tabs = [];
    for (const tx of tabXs) {
      const tab = new THREE.Mesh(tabGeo, tabMat);
      tab.position.set(tx, surfaceY(tx, mainZ - 0.04) + 0.004, mainZ - 0.04);
      tab.rotation.x = Math.PI / 2;
      root.add(tab);
      tabs.push(tab);
    }

    // Optional foreground accent cutout (Spread 2 shouting Snoopy + Spread 6 bottom-right rose)
    let frontPivot = null;
    let frontShadow = null;
    let frontBaseY = 0;
    if (frontTexture) {
      const fx = frontPos ? frontPos.x : 0;
      const fz = frontPos ? frontPos.z : frontZ;
      const fgW = frontPos ? frontPos.w : 0.72;
      const fgH = frontPos ? frontPos.h : 0.54;
      frontBaseY = surfaceY(fx, fz);

      const fgShadowGeo = new THREE.PlaneGeometry(fgW * 0.76, 0.36);
      const fgShadowMat = new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      frontShadow = new THREE.Mesh(fgShadowGeo, fgShadowMat);
      frontShadow.rotation.x = -Math.PI / 2;
      frontShadow.position.set(fx, frontBaseY + 0.003, fz + 0.02);
      root.add(frontShadow);
      this.disposables.push(fgShadowGeo, fgShadowMat);

      frontPivot = new THREE.Group();
      frontPivot.position.set(fx, frontBaseY + 0.002, fz);
      root.add(frontPivot);

      const fgGeo = new THREE.PlaneGeometry(fgW, fgH);
      fgGeo.translate(0, fgH * 0.5 - 0.04, 0);
      const fgMat = new THREE.MeshPhysicalMaterial({
        map: frontTexture,
        normalMap: this.pbrMaps.paperNormalMap,
        normalScale: new THREE.Vector2(0.12, 0.12),
        roughnessMap: this.pbrMaps.paperRoughnessMap,
        roughness: 0.93,
        metalness: 0.0,
        sheen: 0.22,
        sheenRoughness: 0.86,
        sheenColor: new THREE.Color('#fff6ea'),
        envMapIntensity: 0.42,
        transparent: true,
        alphaTest: 0.35,
        side: THREE.FrontSide,
      });
      const fgMesh = new THREE.Mesh(fgGeo, fgMat);
      fgMesh.castShadow = true;
      fgMesh.receiveShadow = true;
      frontPivot.add(fgMesh);

      const fgBackAlpha = createAlphaMaskTexture(frontTexture);
      const fgCoreMat = new THREE.MeshStandardMaterial({
        alphaMap: fgBackAlpha,
        color: 0xeae1d3,
        transparent: true,
        alphaTest: 0.35,
        roughness: 0.96,
        side: THREE.DoubleSide,
      });
      for (const zSlice of [-0.004, -0.008]) {
        const fgSlice = new THREE.Mesh(fgGeo, fgCoreMat);
        fgSlice.position.z = zSlice;
        frontPivot.add(fgSlice);
      }

      const fgBackMat = new THREE.MeshPhysicalMaterial({
        alphaMap: fgBackAlpha,
        normalMap: this.pbrMaps.paperNormalMap,
        normalScale: new THREE.Vector2(0.36, 0.36),
        roughnessMap: this.pbrMaps.paperRoughnessMap,
        color: 0xf4ede2,
        transparent: true,
        alphaTest: 0.35,
        roughness: 0.95,
        metalness: 0.0,
        sheen: 0.22,
        side: THREE.BackSide,
      });
      const fgBackMesh = new THREE.Mesh(fgGeo, fgBackMat);
      fgBackMesh.position.z = -0.012;
      frontPivot.add(fgBackMesh);
      this.disposables.push(fgGeo, fgMat, fgCoreMat, fgBackMat, fgBackAlpha);
    }

    return {
      root,
      mainPivot,
      frontPivot,
      tabs,
      contactShadow,
      uprightTilt,
      setOpenness(openness) {
        const fold = computePopupFold(openness, uprightTilt);
        root.visible = fold.visible;
        if (!fold.visible) return;

        mainPivot.rotation.x = fold.pitch;
        mainPivot.position.y = mainBaseY + fold.liftY;
        mainPivot.scale.y = fold.scaleY;

        // V-fold paper tabs angle backward behind the cutout to brace it against the spine
        const tabAngle = Math.PI / 2 - (Math.PI * 0.78) * fold.eased;
        for (const tab of tabs) {
          tab.rotation.x = tabAngle;
          tab.scale.y = fold.scaleY;
        }

        if (frontPivot) {
          const fgFold = computePopupFold(clamp((openness - 0.06) / 0.94, 0, 1), uprightTilt * 0.7);
          frontPivot.visible = fgFold.visible;
          frontPivot.rotation.x = fgFold.pitch;
          frontPivot.position.y = frontBaseY + fgFold.liftY;
          frontPivot.scale.y = fgFold.scaleY;
          if (frontShadow) {
            frontShadow.material.opacity = fgFold.eased * 0.82;
          }
        }

        contactShadow.material.opacity = fold.eased * 0.85;
      },
    };
  }

  _buildBook() {
    this.contactShadowTex = createContactShadowTexture();
    this.disposables.push(
      this.textures.frontCover,
      this.textures.confession.topCard,
      this.textures.confession.baseCard,
      this.textures.confession.miniCutout,
      this.textures.confession.outerBack,
      this.contactShadowTex
    );
    for (const s of this.textures.spreads) {
      this.disposables.push(s.sky, s.ground, s.mainCutout);
      if (s.frontCutout) this.disposables.push(s.frontCutout);
    }

    // 1. Sturdy Base Board (fixed flat bottom backing of the booklet with soft rounded corners)
    const baseGeo = createCurvedLeafGeometry({
      width: BOOK_W,
      thickness: LEAF_T,
      depth: BOOK_D,
      ...BASE_LEAF_OPTS,
      cornerRadius: 0.045,
    });
    this.disposables.push(baseGeo);

    const baseEdge = this._makeEdgeMaterial('#ECE2D3');
    const baseMaterials = [
      baseEdge,
      baseEdge,
      this._makePaperMaterial(this.textures.confession.baseCard),
      this._makePaperMaterial(this.textures.confession.outerBack),
      baseEdge,
      baseEdge,
    ];
    this.baseGroup = new THREE.Group();
    this.baseGroup.position.set(0, -STEP_Y, 0);
    const baseMesh = new THREE.Mesh(baseGeo, baseMaterials);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    this.baseGroup.add(baseMesh);
    this.bookPivot.add(this.baseGroup);

    // 2. Eight Curved Handmade Cardstock Leaves (Leaf 0..7) with colored stacked edges
    const spreadCount = this.textures.spreads.length; // 7 pop-up spreads
    this.leafGroups = [];
    const leafPairs = [];
    for (let i = 0; i < LEAF_COUNT; i++) {
      const topTex = i === 0 ? this.textures.frontCover : this.textures.spreads[i - 1].ground;
      const bottomTex = i < spreadCount ? this.textures.spreads[i].sky : this.textures.confession.topCard;
      const edge = this.config.spreads[i]?.edgeColor || '#FAF5EE';
      leafPairs.push({ top: topTex, bottom: bottomTex, edge });
    }

    for (let i = 0; i < LEAF_COUNT; i++) {
      const hinge = new THREE.Group();
      // Stepped curved spine offsets so stacked pages never intersect closed OR open!
      const rankFromBottom = LEAF_COUNT - 1 - i;
      hinge.position.set(0, rankFromBottom * STEP_Y, -rankFromBottom * STEP_Z);

      const leafGeo = createCurvedLeafGeometry({
        width: BOOK_W,
        thickness: LEAF_T,
        depth: BOOK_D,
        ...leafCurveOpts(i),
        cornerRadius: 0.045,
      });
      this.disposables.push(leafGeo);

      const edgeMat = this._makeEdgeMaterial(leafPairs[i].edge);
      const mats = [
        edgeMat,
        edgeMat,
        this._makePaperMaterial(leafPairs[i].top),
        this._makePaperMaterial(leafPairs[i].bottom),
        edgeMat,
        edgeMat,
      ];

      const mesh = new THREE.Mesh(leafGeo, mats);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      hinge.add(mesh);

      this.bookPivot.add(hinge);
      this.leafGroups.push(hinge);
    }

    // 3. Rounded craft-paper spine cover seated cleanly behind the stepped hinges
    const spineH = LEAF_COUNT * STEP_Y + 0.055;
    const spineGeo = createCurvedSpineGeometry(BOOK_W + 0.02, spineH, 0.09);
    const spineMat = this._makeEdgeMaterial('#F3ECE2', { useVertexColors: false });
    const spineMesh = new THREE.Mesh(spineGeo, spineMat);
    spineMesh.position.set(0, (LEAF_COUNT - 2) * STEP_Y * 0.5, -LEAF_COUNT * STEP_Z - 0.015);
    spineMesh.castShadow = true;
    spineMesh.receiveShadow = true;
    this.bookPivot.add(spineMesh);
    this.disposables.push(spineGeo);

    // 4. Pop-Up Cutout Assemblies for all 7 Spreads + Exact TikTok Flork Confession Pop-Up
    const spreadConfigs = [
      { tabXs: [-0.36, 0.36], x: 0, width: 2.08, height: 1.56, z: 0.64 },      // 1: Sunny Meadow
      { tabXs: [-0.54], x: -0.54, width: 1.04, height: 1.04, z: 0.50 },        // 2: Calling Wiqie!! (Belle left-back + shouting Snoopy right-front!)
      { tabXs: [-0.36, 0.34], x: 0, width: 2.08, height: 1.56, z: 0.64 },      // 3: Snowy Day
      { tabXs: [-0.26, 0.26], x: 0, width: 2.02, height: 1.52, z: 0.64 },      // 4: Starry Night
      { tabXs: [-0.38, 0.38], x: 0, width: 2.08, height: 1.56, z: 0.64 },      // 5: Dino Onesies
      { tabXs: [-0.36, 0.36], x: 0, width: 2.06, height: 1.54, z: 0.64 },      // 6: Hearts & Roses (+ bottom-right rose)
      { tabXs: [0.26], x: 0, width: 2.26, height: 1.72, z: 0.66 },             // 7: Red Vespa Scooter & Bus
    ];
    this.popups = [];
    for (let s = 0; s < spreadCount; s++) {
      const assets = this.textures.spreads[s];
      const sc = spreadConfigs[s];
      const assembly = this._createPopupAssembly({
        mainTexture: assets.mainCutout,
        frontTexture: assets.frontCutout,
        frontPos: assets.frontPos || null,
        mainX: sc.x,
        mainWidth: sc.width,
        mainHeight: sc.height,
        mainZ: sc.z,
        uprightTilt: -0.06,
        groundSink: 0.04,
        tabXs: sc.tabXs,
        surfaceOpts: leafCurveOpts(s + 1),
      });
      // Mounted directly onto the lower leaf of spread s (which is leaf s + 1)
      this.leafGroups[s + 1].add(assembly.root);
      assembly.setOpenness(0);
      this.popups.push(assembly);
    }

    // Exact TikTok hand-drawn Flork/stick-figure pop-up right across the center crease (step_87)!
    const confessionPopup = this._createPopupAssembly({
      mainTexture: this.textures.confession.miniCutout,
      frontTexture: null,
      mainWidth: 0.94,
      mainHeight: 0.62,
      mainZ: 0.28,
      uprightTilt: -0.2,
      groundSink: 0.03,
      tabXs: [0],
      surfaceOpts: BASE_LEAF_OPTS,
    });
    this.baseGroup.add(confessionPopup.root);
    confessionPopup.setOpenness(0);
    this.popups.push(confessionPopup);
  }

  setState(nextState) {
    const clamped = clampPageState(nextState);
    if (clamped === this.currentState) return false;
    this.currentState = clamped;
    // Gently recenter yaw slightly when moving to cover or confession so text stays crisp
    if (clamped === 0 || clamped === TOTAL_STATES - 1) {
      this.targetYaw = 0;
      this.targetPitch = 0;
    }
    this.onStateChange(this.currentState);
    return true;
  }

  getState() {
    return this.currentState;
  }

  resetView() {
    this.targetYaw = this.currentState === 0 || this.currentState === TOTAL_STATES - 1 ? 0 : 0.1;
    this.targetPitch = 0;
  }

  /**
   * Emits a joyful fountain of 3D paper hearts right out of the open pop-up book!
   */
  triggerCelebration() {
    const heartGeo = createHeartGeometry();
    this.disposables.push(heartGeo);
    const palette = [0xdf3948, 0xf28aa4, 0xf8c655, 0xfaf4eb];

    for (let i = 0; i < 40; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: palette[i % palette.length],
        roughness: 0.55,
        metalness: 0.05,
      });
      this.disposables.push(mat);

      const mesh = new THREE.Mesh(heartGeo, mat);
      const scale = 0.08 + Math.random() * 0.11;
      mesh.scale.setScalar(scale);
      mesh.position.set(
        (Math.random() - 0.5) * 1.4,
        0.5 + Math.random() * 0.5,
        0.3 + Math.random() * 0.9
      );
      mesh.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );

      this.bookPivot.add(mesh);
      this.confetti.push({
        mesh,
        vx: (Math.random() - 0.5) * 1.55,
        vy: 1.85 + Math.random() * 1.9,
        vz: (Math.random() - 0.5) * 1.35,
        rx: (Math.random() - 0.5) * 4.5,
        ry: (Math.random() - 0.5) * 5.2,
        rz: (Math.random() - 0.5) * 3.8,
        age: 0,
        life: 3.2 + Math.random() * 1.8,
      });
    }
  }

  _bindEvents() {
    const el = this.renderer.domElement;
    let pointerDown = false;
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let totalMove = 0;
    let downTime = 0;

    this._onPointerDown = (e) => {
      if (pointerDown) return;
      pointerDown = true;
      pointerId = e.pointerId;
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
      totalMove = 0;
      downTime = performance.now();
      el.setPointerCapture?.(pointerId);
    };

    this._onPointerMove = (e) => {
      if (!pointerDown || e.pointerId !== pointerId) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      totalMove += Math.hypot(dx, dy);

      // Tactile 3D orbit inspection clamped cleanly so book always looks great
      this.targetYaw = clamp(this.targetYaw + dx * 0.0055, -0.68, 0.68);
      this.targetPitch = clamp(this.targetPitch + dy * 0.004, -0.26, 0.36);
    };

    this._onPointerUp = (e) => {
      if (!pointerDown || e.pointerId !== pointerId) return;
      pointerDown = false;
      el.releasePointerCapture?.(pointerId);

      const elapsed = performance.now() - downTime;
      const deltaX = e.clientX - startX;
      const deltaY = e.clientY - startY;

      // Crisp tap on the book opens / turns to the next page
      if (totalMove < 12 && elapsed < 320 && Math.hypot(deltaX, deltaY) < 12) {
        this.onBookTap();
      }
    };

    this._onResize = () => this._handleResize();

    el.addEventListener('pointerdown', this._onPointerDown);
    el.addEventListener('pointermove', this._onPointerMove);
    el.addEventListener('pointerup', this._onPointerUp);
    el.addEventListener('pointercancel', this._onPointerUp);
    window.addEventListener('resize', this._onResize);
  }

  _handleResize() {
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const aspect = width / height;

    this.aspect = aspect;
    this.camera.aspect = aspect;
    // Slightly wider FOV on narrow portrait phones keeps the 3D depth dramatic & centered
    this.camera.fov = aspect < 0.72 ? 43 : 37;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  _computeDesiredCamera() {
    const aspect = this.aspect || 1;
    // Scale distance cleanly across narrow portrait phones, tablets, and wide desktops
    const portraitBoost = aspect < 0.85 ? (0.85 - aspect) * 5.95 : 0;
    const landscapeBoost = aspect > 1.05 ? Math.min(aspect - 1.05, 0.85) * 1.45 : 0;
    const isCover = this.currentState === 0;
    const isConfession = this.currentState === TOTAL_STATES - 1;

    if (isCover) {
      return {
        pos: new THREE.Vector3(
          0,
          4.35 + portraitBoost * 0.72 + landscapeBoost * 0.5,
          4.35 + portraitBoost * 0.92 + landscapeBoost * 0.5
        ),
        target: new THREE.Vector3(0, 0.14, 1.18),
      };
    }

    if (isConfession) {
      return {
        pos: new THREE.Vector3(
          0,
          2.65 + portraitBoost * 0.36 + landscapeBoost * 0.45,
          5.3 + portraitBoost * 1.02 + landscapeBoost * 1.1
        ),
        target: new THREE.Vector3(0, 0.94, 0.45),
      };
    }

    // Open 3D Pop-Up Spreads (1..6): warm tabletop hand-held 3/4 perspective
    return {
      pos: new THREE.Vector3(
        0,
        3.0 + portraitBoost * 0.45 + landscapeBoost * 0.55,
        5.55 + portraitBoost * 1.02 + landscapeBoost * 1.15
      ),
      target: new THREE.Vector3(0, 0.88, 0.64),
    };
  }

  _animate(now) {
    this.rafId = requestAnimationFrame(this._animate);
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    // 1. Critically-damped spring page turning for all 7 leaves
    const stiffness = 42;
    const damping = 11.2;
    for (let i = 0; i < LEAF_COUNT; i++) {
      const target = getLeafTargetAngle(i, this.currentState);
      const diff = target - this.leafAngles[i];
      const accel = diff * stiffness - this.leafVelocities[i] * damping;
      this.leafVelocities[i] += accel * dt;
      this.leafAngles[i] = clamp(this.leafAngles[i] + this.leafVelocities[i] * dt, 0, Math.PI * 0.82);
      this.leafGroups[i].rotation.x = -this.leafAngles[i];
    }

    // 2. Sync every V-fold pop-up assembly directly to its live angular spread gap!
    const spreadCount = this.textures.spreads.length;
    for (let s = 0; s < spreadCount; s++) {
      const upperAngle = this.leafAngles[s];
      const lowerAngle = this.leafAngles[s + 1];
      const openness = getSpreadOpenness(upperAngle, lowerAngle);
      this.popups[s].setOpenness(openness);
    }
    // Confession Flork pop-up sits between last flipping leaf and fixed base board (angle 0)
    const confessionOpenness = getSpreadOpenness(this.leafAngles[LEAF_COUNT - 1], 0);
    this.popups[spreadCount].setOpenness(confessionOpenness);

    // 3. Smooth touch-orbit inspection + subtle natural hand-held breath on open book
    const lerpRate = 1 - Math.exp(-8.5 * dt);
    this.yaw += (this.targetYaw - this.yaw) * lerpRate;
    this.pitch += (this.targetPitch - this.pitch) * lerpRate;

    const idleSway = Math.sin(this.elapsed * 1.15) * 0.014;
    this.bookPivot.rotation.y = this.yaw + idleSway;
    this.bookPivot.rotation.x = this.pitch;

    // 4. Smooth camera framing transition across states & viewport aspect ratios
    const desired = this._computeDesiredCamera();
    const camLerp = 1 - Math.exp(-5.2 * dt);
    this.camPos.lerp(desired.pos, camLerp);
    this.camTarget.lerp(desired.target, camLerp);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    // 5. Animate 3D celebration paper hearts
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const p = this.confetti[i];
      p.age += dt;
      p.vy -= 2.4 * dt; // soft paper gravity
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      p.mesh.rotation.z += p.rz * dt;

      const fade = clamp(1 - p.age / p.life, 0, 1);
      p.mesh.scale.setScalar(Math.max(0.001, fade * 0.14));
      if (p.age >= p.life) {
        this.bookPivot.remove(p.mesh);
        this.confetti.splice(i, 1);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this._onPointerDown);
    el.removeEventListener('pointermove', this._onPointerMove);
    el.removeEventListener('pointerup', this._onPointerUp);
    el.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('resize', this._onResize);

    for (const item of this.disposables) {
      item.dispose?.();
    }
    this.pbrMaps?.dispose();
    this.envRenderTarget?.dispose();
    this.renderer.dispose();
    if (el.parentNode) {
      el.parentNode.removeChild(el);
    }
  }
}
