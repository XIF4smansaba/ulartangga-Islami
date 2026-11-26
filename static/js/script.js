// ============================================================================
// KONFIGURASI PEMAIN & STATE GAME
// ============================================================================
const PLAYER_PRESETS = [
  { defaultName: "Siswa 1", color: "#dc2626", hex: 0xdc2626, icon: "🌙", hat: "Peci Merah", hatType: "peci" },
  { defaultName: "Siswa 2", color: "#0284c7", hex: 0x0284c7, icon: "🕌", hat: "Peci Biru", hatType: "beanie" },
  { defaultName: "Siswa 3", color: "#d97706", hex: 0xd97706, icon: "⭐", hat: "Mahkota Emas", hatType: "crown" },
  { defaultName: "Siswa 4", color: "#7c3aed", hex: 0x7c3aed, icon: "✨", hat: "Sorban Ungu", hatType: "turban" },
];

let selectedMode = "bot";
let selectedCategory = "semua";
let players = [];
let currentTurn = 0;
let isBusy = false;
let soundEnabled = true;
let boardData = { tangga: {}, ular: {}, petak_amal: [], petak_hikmah: [] };

let currentQuiz = null;
let currentDiceValue = 1;
let quizTimerInterval = null;
let quizSecondsLeft = 20;
let hintUsedThisTurn = false;
let usedQuestionIds = [];

let scene, camera, renderer, controls;
let diceMesh, diceTargetRot = { x: 0, y: 0, z: 0 };
let isDiceRolling = false;
let pawnMeshes = [];
let goldenParticles;
let floatingDecor = [];
let movingClouds = [];
let flyingBirds = [];
let confettiBursts = [];
let activeTurnRing;
let activeArrow;
let landingRipples = [];
let shakeIntensity = 0;
let fireworkInterval = null;

let isCameraZoomed = false;
let isCameraReturning = false;
let focusedPawnIndex = -1;

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

const TILE_SIZE = 1.04;
const STEP_HEIGHT = 0.42;

// ============================================================================
// AUDIO SINTETIS
// ============================================================================
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, duration = 0.12, type = "sine", vol = 0.12) {
  if (!soundEnabled) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// ============================================================================
// KOORDINAT 3D BERTINGKAT
// ============================================================================
function getTileGrid(tile) {
  const idx = tile - 1;
  const row = Math.floor(idx / 10);
  let col = idx % 10;
  if (row % 2 === 1) col = 9 - col;
  return { row, col };
}

function tileCenter(tile) {
  const { row, col } = getTileGrid(tile);
  const x = (col - 4.5) * TILE_SIZE;
  const z = (4.5 - row) * TILE_SIZE;
  const y = (row + 1) * STEP_HEIGHT;
  return new THREE.Vector3(x, y, z);
}

function tileToWorld(tile, playerIdx = 0) {
  if (tile <= 0) {
    return new THREE.Vector3(-4.2 + playerIdx * 0.72, 0.15, 6.2);
  }
  const center = tileCenter(tile);
  const offsets = [
    [-0.18, -0.18],
    [0.18, -0.18],
    [-0.18, 0.18],
    [0.18, 0.18],
  ];
  const [ox, oz] = offsets[playerIdx % 4];
  return new THREE.Vector3(center.x + ox, center.y, center.z + oz);
}

// ============================================================================
// KONFIGURASI KAMERA RESPONSIF (HP PORTRAIT, TABLET, LAPTOP)
// ============================================================================
function getDefaultCameraConfig() {
  const aspect = window.innerWidth / window.innerHeight;
  if (aspect < 0.75) {
    return {
      pos: new THREE.Vector3(0, 17.5, 25.5),
      target: new THREE.Vector3(0, 1.8, 0.5),
    };
  } else if (aspect < 1.1) {
    return {
      pos: new THREE.Vector3(0, 13.5, 19.5),
      target: new THREE.Vector3(0, 1.9, 0.2),
    };
  }
  return {
    pos: new THREE.Vector3(0, 10.2, 14.8),
    target: new THREE.Vector3(0, 2.0, 0),
  };
}

function resetCamera() {
  isCameraZoomed = false;
  isCameraReturning = false;
  const cfg = getDefaultCameraConfig();
  camera.position.copy(cfg.pos);
  if (controls) {
    controls.target.copy(cfg.target);
    controls.update();
  }
}

// ============================================================================
// INISIALISASI SCENE 3D HD
// ============================================================================
async function init3D() {
  const container = document.getElementById("canvas-container");
  const isMobile = window.innerWidth < 768;

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x7dd3fc, 0.016);

  camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
  resetCamera();

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.4 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputEncoding = THREE.sRGBEncoding;
  container.appendChild(renderer.domElement);

  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI / 2.1;
  controls.minDistance = 8;
  controls.maxDistance = 45;
  resetCamera();

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x88c9b3, 0.92);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff9e6, 1.05);
  keyLight.position.set(10, 20, 14);
  keyLight.castShadow = true;
  const shadowSize = isMobile ? 1024 : 2048;
  keyLight.shadow.mapSize.width = shadowSize;
  keyLight.shadow.mapSize.height = shadowSize;
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 10;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffdf88, 0.45);
  rimLight.position.set(-10, 10, -10);
  scene.add(rimLight);

  const res = await fetch("/api/board-data");
  boardData = await res.json();

  buildSteppedBoardHD();
  buildTopIslamicArch();
  buildSkyDecorations();
  buildSideOasisAndMinarets();
  buildFloatingLanterns();
  buildGoldenParticles();
  buildLaddersStepped();
  buildSnakesStepped();
  buildDiceHD();
  buildActiveTurnRing();
  buildActiveArrow();

  renderer.domElement.addEventListener("pointerdown", onCanvasClick);
  window.addEventListener("resize", onWindowResize);

  animate();
}

// ============================================================================
// PAPAN 100 BALOK BERTINGKAT 3D HD COLORFUL + PULAU AWAN PUTIH
// ============================================================================
function createTileTopTexture(num, bgHex, icon, label) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 240);

  ctx.save();
  ctx.translate(128, 128);
  ctx.strokeStyle = "rgba(15, 68, 52, 0.1)";
  ctx.lineWidth = 4;
  ctx.strokeRect(-44, -44, 88, 88);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-44, -44, 88, 88);
  ctx.restore();

  ctx.fillStyle = "#0f3d2e";
  ctx.font = "900 54px Nunito, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(String(num), 20, 16);

  if (icon) {
    ctx.font = "74px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(icon, 144, 134);
  }

  if (label) {
    ctx.fillStyle = "rgba(15, 68, 52, 0.88)";
    ctx.fillRect(24, 196, 208, 40);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 24px Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 128, 216);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function buildSteppedBoardHD() {
  const island = new THREE.Mesh(
    new THREE.CylinderGeometry(9.6, 10.2, 0.45, 48),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })
  );
  island.position.set(0, -0.35, 0.2);
  island.receiveShadow = true;
  scene.add(island);

  const baseMesh = new THREE.Mesh(
    new THREE.BoxGeometry(11.4, 0.25, 11.4),
    new THREE.MeshStandardMaterial({ color: 0x0f4c3a, roughness: 0.35, metalness: 0.15 })
  );
  baseMesh.position.set(0, -0.1, 0);
  baseMesh.receiveShadow = true;
  scene.add(baseMesh);

  const ladderStarts = Object.keys(boardData.tangga).map(Number);
  const snakeHeads = Object.keys(boardData.ular).map(Number);
  const amalTiles = boardData.petak_amal || [];
  const hikmahTiles = boardData.petak_hikmah || [];
  const islamicIcons = ["🕌", "🌙", "📿", "✨", "⭐"];

  const sidePalette = [0x8b5cf6, 0x06b6d4, 0xec4899, 0x10b981, 0x3b82f6];
  const topPalette = ["#f5f3ff", "#ecfeff", "#fdf2f8", "#ecfdf5", "#eff6ff"];

  for (let num = 1; num <= 100; num++) {
    const { row, col } = getTileGrid(num);
    const x = (col - 4.5) * TILE_SIZE;
    const z = (4.5 - row) * TILE_SIZE;
    const height = (row + 1) * STEP_HEIGHT;

    let topBg = topPalette[(row + col) % topPalette.length];
    let sideColor = sidePalette[(row + col) % sidePalette.length];
    let icon = "";
    let label = "";

    if (num === 100) {
      topBg = "#fde08d";
      sideColor = 0xd4af37;
      icon = "🕋";
      label = "FINISH";
    } else if (num === 1) {
      topBg = "#bbf7d0";
      sideColor = 0x10b981;
      icon = "🕌";
      label = "MULAI";
    } else if (amalTiles.includes(num)) {
      topBg = "#dcfce7";
      sideColor = 0x16a34a;
      icon = "🤲";
      label = "BERKAH";
    } else if (hikmahTiles.includes(num)) {
      topBg = "#e0f2fe";
      sideColor = 0x0284c7;
      icon = "📖";
      label = "HIKMAH";
    } else if (ladderStarts.includes(num)) {
      topBg = "#fef08a";
      sideColor = 0xeab308;
      icon = "✨";
      label = "NAIK";
    } else if (snakeHeads.includes(num)) {
      topBg = "#fecaca";
      sideColor = 0xdc2626;
      icon = "⚠️";
      label = "UJIAN";
    } else if (num % 4 === 0) {
      icon = islamicIcons[(num / 4) % islamicIcons.length];
    }

    const sideMat = new THREE.MeshStandardMaterial({ color: sideColor, roughness: 0.3, metalness: 0.1 });
    const topMat = new THREE.MeshStandardMaterial({
      map: createTileTopTexture(num, topBg, icon, label),
      roughness: 0.32,
      metalness: 0.05,
    });

    const block = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, height, 0.96),
      [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
    );
    block.position.set(x, height / 2, z);
    block.castShadow = true;
    block.receiveShadow = true;
    scene.add(block);
  }
}

// ============================================================================
// GERBANG KUBAH MASJID & BULAN SABIT BINTANG 5 SUDUT 3D
// ============================================================================
function buildTopIslamicArch() {
  const topY = 10 * STEP_HEIGHT;
  const archGroup = new THREE.Group();
  const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.25, metalness: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a83e, roughness: 0.22, metalness: 0.88 });

  [-1.6, 1.6].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.5, 16), emeraldMat);
    pillar.position.set(px, 0.75, 0);
    pillar.castShadow = true;
    archGroup.add(pillar);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 16), goldMat);
    ring.position.set(px, 1.48, 0);
    archGroup.add(ring);
  });

  const beam = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.2, 0.28), emeraldMat);
  beam.position.set(0, 1.58, 0);
  archGroup.add(beam);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.7, 28, 20, 0, Math.PI * 2, 0, Math.PI / 2), emeraldMat);
  dome.position.set(0, 1.68, 0);
  dome.castShadow = true;
  archGroup.add(dome);

  const domeRim = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 12, 32), goldMat);
  domeRim.rotation.x = Math.PI / 2;
  domeRim.position.set(0, 1.7, 0);
  archGroup.add(domeRim);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.05, 0.36, 16), goldMat);
  spire.position.set(0, 2.48, 0);
  archGroup.add(spire);

  const bead1 = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), goldMat);
  bead1.scale.set(1, 0.65, 1);
  bead1.position.set(0, 2.42, 0);
  archGroup.add(bead1);

  const bead2 = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 16), goldMat);
  bead2.scale.set(1, 0.75, 1);
  bead2.position.set(0, 2.57, 0);
  archGroup.add(bead2);

  const R = 0.38;
  const r = 0.31;
  const d = 0.14;
  const ix = (R * R - r * r + d * d) / (2 * d);
  const iy = Math.sqrt(Math.max(0, R * R - ix * ix));
  const a1 = Math.atan2(iy, ix);
  const a2 = Math.atan2(iy, ix - d);

  const crescentShape = new THREE.Shape();
  crescentShape.absarc(0, 0, R, a1, Math.PI * 2 - a1, false);
  crescentShape.absarc(d, 0, r, -a2, a2, true);

  const crescentGeo = new THREE.ExtrudeGeometry(crescentShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 5,
    curveSegments: 48,
  });
  crescentGeo.center();

  const crescent = new THREE.Mesh(crescentGeo, goldMat);
  crescent.position.set(-0.02, 2.94, 0);
  crescent.rotation.z = 0.38;
  crescent.castShadow = true;
  archGroup.add(crescent);

  const starShape = new THREE.Shape();
  const outerR = 0.17;
  const innerR = 0.068;
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const sx = Math.cos(angle) * rad;
    const sy = Math.sin(angle) * rad;
    if (i === 0) starShape.moveTo(sx, sy);
    else starShape.lineTo(sx, sy);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.015,
    bevelSegments: 3,
  });
  starGeo.center();

  const star = new THREE.Mesh(starGeo, goldMat);
  star.position.set(0.22, 3.04, 0);
  star.rotation.z = -0.15;
  star.castShadow = true;
  archGroup.add(star);

  archGroup.position.set(0, topY, -5.35);
  scene.add(archGroup);
}

// ============================================================================
// DEKORASI LANGIT MERIAH & RINGAN: PELANGI, MATAHARI, 16 AWAN, & BURUNG 3D
// ============================================================================
function buildSkyDecorations() {
  const rainbowColors = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x06b6d4, 0x3b82f6, 0x8b5cf6];
  rainbowColors.forEach((col, i) => {
    const radius = 5.6 - i * 0.24;
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.12, 10, 40, Math.PI),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, emissive: col, emissiveIntensity: 0.15 })
    );
    arc.position.set(0, 3.8, -7.8);
    scene.add(arc);
  });

  const sunGroup = new THREE.Group();
  sunGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.1, 18, 18), new THREE.MeshBasicMaterial({ color: 0xfde047 })));
  const rayMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.65, 6), rayMat);
    ray.position.set(Math.cos(angle) * 1.55, Math.sin(angle) * 1.55, 0);
    ray.rotation.z = angle - Math.PI / 2;
    sunGroup.add(ray);
  }
  sunGroup.position.set(-7.6, 8.2, -8.5);
  scene.add(sunGroup);
  floatingDecor.push({ mesh: sunGroup, baseY: 8.2, speed: 0.0015, amp: 0.18, spin: 0.006 });

  const sharedPuffGeo = new THREE.SphereGeometry(1, 10, 10);
  const sharedCloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    transparent: true,
    opacity: 0.94,
  });

  const cloudSpecs = [
    [-9.5, 7.2, -7.5, 1.35, 0.0045],
    [-4.2, 6.6, -8.2, 1.05, 0.0035],
    [1.2, 8.6, -9.0, 1.55, 0.0025],
    [6.8, 7.8, -6.8, 1.3, -0.0035],
    [11.0, 6.8, -8.5, 1.2, -0.004],
    [-11.5, 5.5, -3.5, 1.1, 0.003],
    [10.8, 5.8, -2.5, 1.15, -0.003],
    [-8.5, 8.5, -11.0, 1.7, 0.002],
    [7.5, 9.0, -11.5, 1.6, -0.002],
    [-9.8, -0.8, 3.5, 1.4, 0.002],
    [9.8, -0.6, 4.0, 1.35, -0.002],
    [-6.5, -1.2, 8.8, 1.25, 0.0018],
    [6.5, -1.1, 8.5, 1.3, -0.0018],
    [0.0, -1.5, 9.8, 1.5, 0.0015],
    [-10.5, 1.5, -1.0, 1.2, 0.0025],
    [10.5, 1.8, -0.5, 1.25, -0.0025],
  ];

  cloudSpecs.forEach(([cx, cy, cz, scale, speedX]) => {
    const cg = new THREE.Group();
    [
      [0, 0, 0, 0.72],
      [-0.62, -0.1, 0, 0.54],
      [0.62, -0.1, 0, 0.56],
      [0.18, 0.28, 0, 0.52],
      [-0.25, 0.2, 0.25, 0.45],
    ].forEach(([x, y, z, r]) => {
      const puff = new THREE.Mesh(sharedPuffGeo, sharedCloudMat);
      puff.position.set(x, y, z);
      puff.scale.setScalar(r);
      cg.add(puff);
    });
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(scale);
    scene.add(cg);
    movingClouds.push({ mesh: cg, speedX });
  });

  const wingGeo = new THREE.PlaneGeometry(0.32, 0.14);
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });

  for (let i = 0; i < 6; i++) {
    const bird = new THREE.Group();
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.x = -0.16;
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.x = 0.16;
    bird.add(leftWing, rightWing);
    scene.add(bird);

    flyingBirds.push({
      group: bird,
      leftWing,
      rightWing,
      radius: 6.5 + i * 1.1,
      height: 5.8 + (i % 3) * 1.1,
      angle: (i / 6) * Math.PI * 2,
      speed: 0.004 + (i % 2) * 0.0015,
      flapOffset: i * 1.4,
    });
  }
}

// ============================================================================
// MENARA MASJID MINI & POHON KURMA 3D
// ============================================================================
function buildSideOasisAndMinarets() {
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.4 });
  const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.3, metalness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.2, metalness: 0.8 });

  [-6.8, 6.8].forEach((mx) => {
    const minaret = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 5.2, 16), wallMat);
    tower.position.y = 2.6;
    tower.castShadow = true;
    minaret.add(tower);

    const balcony = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.25, 16), goldMat);
    balcony.position.y = 4.5;
    minaret.add(balcony);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2), emeraldMat);
    dome.position.y = 5.2;
    minaret.add(dome);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.55, 10), goldMat);
    spire.position.y = 5.85;
    minaret.add(spire);

    minaret.position.set(mx, 0, -4.6);
    scene.add(minaret);
  });

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 });

  [[-6.7, 2.2], [6.7, 2.2], [-6.9, -1.2], [6.9, -1.2]].forEach(([px, pz]) => {
    const palm = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 2.4, 10), trunkMat);
    trunk.position.y = 1.2;
    trunk.castShadow = true;
    palm.add(trunk);

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.35, 6), leafMat);
      leaf.position.set(Math.cos(angle) * 0.55, 2.35, Math.sin(angle) * 0.55);
      leaf.rotation.z = -Math.cos(angle) * 1.05;
      leaf.rotation.x = Math.sin(angle) * 1.05;
      palm.add(leaf);
    }
    palm.position.set(px, 0, pz);
    scene.add(palm);
  });
}

// ============================================================================
// LENTERA EMAS (FANOOS), BALON, & PARTIKEL CAHAYA EMAS
// ============================================================================
function buildFloatingLanterns() {
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.2 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 1.1 });

  [
    [-6.5, 4.4, 3.8, 0x38bdf8],
    [6.5, 4.6, 3.8, 0xfacc15],
    [-7.1, 5.2, 0.2, 0xec4899],
    [7.1, 5.0, 0.2, 0x22c55e],
    [-8.0, 2.5, 5.2, 0xf43f5e],
    [8.0, 2.8, 5.2, 0xa855f7],
  ].forEach(([x, y, z, col], i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), glowMat));
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.28, 8), goldMat);
    cap.position.y = 0.36;
    g.add(cap);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.14, 8), goldMat);
    base.position.y = -0.32;
    g.add(base);

    const balloon = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 16, 16),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.2, metalness: 0.1 })
    );
    balloon.position.set(x < 0 ? -0.8 : 0.8, 0.6, -0.4);
    g.add(balloon);

    g.position.set(x, y, z);
    scene.add(g);
    floatingDecor.push({ mesh: g, baseY: y, speed: 0.002 + i * 0.0004, amp: 0.28, spin: 0.01 });
  });
}

function buildGoldenParticles() {
  const count = 110;
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 16;
    positions[i * 3 + 1] = Math.random() * 6.5 + 1.0;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 16;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  goldenParticles = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xfacc15, size: 0.15, transparent: true, opacity: 0.78 })
  );
  scene.add(goldenParticles);
}

// ============================================================================
// EFEK 3D: KONFETI, CINCIN AURA, PANAH PENUNJUK, LABEL NAMA, & KEMBANG API
// ============================================================================
function spawnConfettiBurst(originVec) {
  const colors = [0xfacc15, 0x22c55e, 0x38bdf8, 0xec4899, 0xf97316];
  const group = new THREE.Group();
  const particles = [];

  for (let i = 0; i < 36; i++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.11, 0.03),
      new THREE.MeshBasicMaterial({ color: colors[i % colors.length] })
    );
    mesh.position.copy(originVec);
    mesh.position.y += 0.6;
    group.add(mesh);
    particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.14,
      vy: Math.random() * 0.18 + 0.08,
      vz: (Math.random() - 0.5) * 0.14,
    });
  }
  scene.add(group);
  confettiBursts.push({ group, particles, life: 70 });
}

function buildActiveTurnRing() {
  const geo = new THREE.RingGeometry(0.28, 0.38, 32);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  activeTurnRing = new THREE.Mesh(geo, mat);
  activeTurnRing.rotation.x = -Math.PI / 2;
  activeTurnRing.visible = false;
  scene.add(activeTurnRing);
}

function createNameTagSprite(nama, poin, colorHex) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "rgba(15, 42, 36, 0.88)";
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(14, 14, 484, 116, 58);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 42px Nunito, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(nama, 256, 52);

  ctx.fillStyle = "#fde047";
  ctx.font = "800 32px Nunito, sans-serif";
  ctx.fillText(`★ ${poin} Poin`, 256, 98);

  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.65, 0.46, 1);
  sprite.renderOrder = 10;
  return sprite;
}

function updatePawnLabel(pawn, player) {
  const oldTag = pawn.getObjectByName("nameTag");
  if (oldTag) pawn.remove(oldTag);
  const newTag = createNameTagSprite(player.nama, player.poin, player.color);
  newTag.name = "nameTag";
  newTag.position.set(0, 1.38, 0);
  pawn.add(newTag);
}

function buildActiveArrow() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.5,
  });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 12), mat);
  shaft.position.y = 0.28;
  group.add(shaft);

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 16), mat);
  head.rotation.x = Math.PI;
  head.position.y = 0.06;
  group.add(head);

  group.visible = false;
  activeArrow = group;
  scene.add(activeArrow);
}

function spawnLandingRipple(pos, colorHex = 0xfacc15) {
  const geo = new THREE.RingGeometry(0.15, 0.25, 28);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const ring = new THREE.Mesh(geo, mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(pos.x, pos.y + 0.03, pos.z);
  scene.add(ring);
  landingRipples.push({ mesh: ring, scale: 1, opacity: 0.85 });
}

function startVictoryFireworks() {
  stopVictoryFireworks();
  fireworkInterval = setInterval(() => {
    const pos = new THREE.Vector3(
      (Math.random() - 0.5) * 10,
      Math.random() * 3.5 + 4.8,
      (Math.random() - 0.5) * 6 - 3
    );
    spawnConfettiBurst(pos);
    playTone(500 + Math.random() * 400, 0.14, "triangle", 0.08);
  }, 650);
}

function stopVictoryFireworks() {
  if (fireworkInterval) {
    clearInterval(fireworkInterval);
    fireworkInterval = null;
  }
}

// ============================================================================
// TANGGA & ULAR 3D BERTINGKAT
// ============================================================================
function buildLaddersStepped() {
  const railMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.2 });
  const rungMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.35, metalness: 0.25 });

  Object.entries(boardData.tangga).forEach(([startStr, end]) => {
    const start = tileCenter(Number(startStr));
    const finish = tileCenter(Number(end));
    start.y += 0.08;
    finish.y += 0.08;

    const dir = new THREE.Vector3().subVectors(finish, start);
    const flatDir = new THREE.Vector3(dir.x, 0, dir.z);
    const perp = new THREE.Vector3(-flatDir.z, 0, flatDir.x).normalize().multiplyScalar(0.18);
    const mid = new THREE.Vector3().addVectors(start, finish).multiplyScalar(0.5);
    mid.y += 0.75;

    [-1, 1].forEach((side) => {
      const offset = perp.clone().multiplyScalar(side);
      const curve = new THREE.CatmullRomCurve3([start.clone().add(offset), mid.clone().add(offset), finish.clone().add(offset)]);
      const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.048, 12, false), railMat);
      rail.castShadow = true;
      scene.add(rail);
    });

    const centerCurve = new THREE.CatmullRomCurve3([start, mid, finish]);
    const steps = Math.max(5, Math.floor(dir.length() * 2.3));
    for (let i = 1; i < steps; i++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.36, 12), rungMat);
      rung.position.copy(centerCurve.getPoint(i / steps));
      rung.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), perp.clone().normalize());
      rung.castShadow = true;
      scene.add(rung);
    }
  });
}

function buildSnakesStepped() {
  const snakeColors = [0xec4899, 0xf97316, 0x8b5cf6, 0x10b981, 0x06b6d4, 0xeab308, 0xef4444, 0x6366f1];
  let idx = 0;

  Object.entries(boardData.ular).forEach(([headStr, tail]) => {
    const head = tileCenter(Number(headStr));
    const tailPos = tileCenter(Number(tail));
    head.y += 0.16;
    tailPos.y += 0.16;

    const dir = new THREE.Vector3().subVectors(tailPos, head);
    const flatDir = new THREE.Vector3(dir.x, 0, dir.z);
    const perp = new THREE.Vector3(-flatDir.z, 0, flatDir.x).normalize();

    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const p = new THREE.Vector3().lerpVectors(head, tailPos, t);
      p.addScaledVector(perp, Math.sin(t * Math.PI * 2.4) * 0.36 * (1 - t * 0.3));
      p.y += 0.32 + Math.sin(t * Math.PI) * 0.48;
      pts.push(p);
    }

    const snakeMat = new THREE.MeshStandardMaterial({ color: snakeColors[idx++ % snakeColors.length], roughness: 0.2, metalness: 0.15 });
    const body = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.12, 16, false), snakeMat);
    body.castShadow = true;
    scene.add(body);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 24), snakeMat);
    headMesh.position.copy(pts[0]);
    headMesh.castShadow = true;
    scene.add(headMesh);

    const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyeBlack = new THREE.MeshBasicMaterial({ color: 0x111111 });
    [-0.07, 0.07].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 12), eyeWhite);
      eye.position.set(pts[0].x + ex, pts[0].y + 0.1, pts[0].z + 0.12);
      scene.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), eyeBlack);
      pupil.position.set(pts[0].x + ex, pts[0].y + 0.11, pts[0].z + 0.16);
      scene.add(pupil);
    });
  });
}

// ============================================================================
// DADU & BIDAK 3D HD (DENGAN BOLA PERISAI & LABEL NAMA)
// ============================================================================
function createDiceFaceTexture(num) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fffdf5";
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "#d4af37";
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, 488, 488);

  const pips = {
    1: [[256, 256]],
    2: [[140, 140], [372, 372]],
    3: [[140, 140], [256, 256], [372, 372]],
    4: [[140, 140], [372, 140], [140, 372], [372, 372]],
    5: [[140, 140], [372, 140], [256, 256], [140, 372], [372, 372]],
    6: [[140, 128], [372, 128], [140, 256], [372, 256], [140, 384], [372, 384]],
  };

  ctx.fillStyle = num === 1 || num === 4 ? "#b91c1c" : "#0f4434";
  pips[num].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function buildDiceHD() {
  const materials = [3, 4, 1, 6, 2, 5].map(
    (n) => new THREE.MeshStandardMaterial({ map: createDiceFaceTexture(n), roughness: 0.25, metalness: 0.08 })
  );
  diceMesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), materials);
  diceMesh.position.set(0.3, 0.72, 6.4);
  diceMesh.castShadow = true;
  scene.add(diceMesh);
}

function getDiceRotationForValue(val) {
  return {
    1: { x: 0, y: 0, z: 0 },
    2: { x: -Math.PI / 2, y: 0, z: 0 },
    3: { x: 0, y: 0, z: Math.PI / 2 },
    4: { x: 0, y: 0, z: -Math.PI / 2 },
    5: { x: Math.PI / 2, y: 0, z: 0 },
    6: { x: Math.PI, y: 0, z: 0 },
  }[val];
}

function createPawnMesh(preset) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: preset.hex, roughness: 0.3, metalness: 0.1 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffe4c4, roughness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.65, roughness: 0.25 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.44, 24), bodyMat);
  body.position.y = 0.22;
  body.castShadow = true;
  group.add(body);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.05, 24), goldMat);
  belt.position.y = 0.24;
  group.add(belt);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 24, 24), skinMat);
  head.position.y = 0.54;
  head.castShadow = true;
  group.add(head);

  if (preset.hatType === "peci") {
    const peci = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.16, 24), bodyMat);
    peci.position.y = 0.72;
    group.add(peci);
  } else if (preset.hatType === "beanie") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2), bodyMat);
    cap.position.y = 0.58;
    group.add(cap);
  } else if (preset.hatType === "crown") {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.16, 8), goldMat);
    crown.position.y = 0.72;
    group.add(crown);
  } else if (preset.hatType === "turban") {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.06, 14, 24), bodyMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.67;
    group.add(ring);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), goldMat);
    top.position.y = 0.71;
    group.add(top);
  }

  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 20, 20),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.35,
      roughness: 0.1,
    })
  );
  shieldMesh.name = "shield";
  shieldMesh.position.y = 0.46;
  shieldMesh.visible = false;
  group.add(shieldMesh);

  const labelSprite = createNameTagSprite(preset.nama || preset.defaultName, preset.poin || 0, preset.color);
  labelSprite.name = "nameTag";
  labelSprite.position.set(0, 1.38, 0);
  group.add(labelSprite);

  return group;
}

function spawnPawns() {
  pawnMeshes.forEach((m) => scene.remove(m));
  pawnMeshes = [];
  players.forEach((p, i) => {
    const pawn = createPawnMesh(p);
    pawn.position.copy(tileToWorld(p.posisi, i));
    scene.add(pawn);
    pawnMeshes.push(pawn);
  });
}

// ============================================================================
// ANIMASI LOOP UTAMA
// ============================================================================
function animate() {
  requestAnimationFrame(animate);
  controls.update();

  const now = Date.now();

  floatingDecor.forEach((item) => {
    item.mesh.position.y = item.baseY + Math.sin(now * item.speed) * item.amp;
    item.mesh.rotation.y += item.spin;
  });

  movingClouds.forEach((c) => {
    c.mesh.position.x += c.speedX;
    if (c.mesh.position.x > 15) c.mesh.position.x = -15;
    if (c.mesh.position.x < -15) c.mesh.position.x = 15;
  });

  flyingBirds.forEach((b) => {
    b.angle += b.speed;
    b.group.position.set(
      Math.cos(b.angle) * b.radius,
      b.height + Math.sin(now * 0.003 + b.flapOffset) * 0.25,
      Math.sin(b.angle) * b.radius - 2.5
    );
    b.group.rotation.y = -b.angle;
    const flap = Math.sin(now * 0.014 + b.flapOffset) * 0.65;
    b.leftWing.rotation.z = flap;
    b.rightWing.rotation.z = -flap;
  });

  if (goldenParticles) {
    goldenParticles.rotation.y += 0.0015;
    const posAttr = goldenParticles.geometry.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + 0.008;
      if (y > 7.5) y = 0.8;
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;
  }

  for (let i = confettiBursts.length - 1; i >= 0; i--) {
    const burst = confettiBursts[i];
    burst.life--;
    burst.particles.forEach((p) => {
      p.mesh.position.x += p.vx;
      p.mesh.position.y += p.vy;
      p.mesh.position.z += p.vz;
      p.vy -= 0.006;
      p.mesh.rotation.x += 0.15;
      p.mesh.rotation.y += 0.12;
    });
    if (burst.life <= 0) {
      scene.remove(burst.group);
      confettiBursts.splice(i, 1);
    }
  }

  if (diceMesh) {
    if (isDiceRolling) {
      diceMesh.rotation.x += 0.32;
      diceMesh.rotation.y += 0.28;
      diceMesh.position.y = 0.72 + Math.abs(Math.sin(now * 0.015)) * 0.55;
    } else {
      diceMesh.rotation.x += (diceTargetRot.x - diceMesh.rotation.x) * 0.15;
      diceMesh.rotation.y += (diceTargetRot.y - diceMesh.rotation.y) * 0.15;
      diceMesh.rotation.z += (diceTargetRot.z - diceMesh.rotation.z) * 0.15;
      const hoverY = !isBusy && players.length ? 0.76 + Math.sin(now * 0.005) * 0.08 : 0.72;
      diceMesh.position.y += (hoverY - diceMesh.position.y) * 0.15;
    }
  }

  if (activeTurnRing && pawnMeshes[currentTurn]) {
    const pPos = pawnMeshes[currentTurn].position;
    activeTurnRing.visible = true;
    activeTurnRing.position.set(pPos.x, pPos.y + 0.03, pPos.z);
    activeTurnRing.rotation.z += 0.04;
    const pulse = 1 + Math.sin(now * 0.008) * 0.14;
    activeTurnRing.scale.set(pulse, pulse, 1);
  }

  if (activeArrow && pawnMeshes[currentTurn]) {
    const pPos = pawnMeshes[currentTurn].position;
    activeArrow.visible = true;
    activeArrow.position.set(pPos.x, pPos.y + 1.75 + Math.sin(now * 0.008) * 0.14, pPos.z);
    activeArrow.rotation.y += 0.04;
  }

  for (let i = landingRipples.length - 1; i >= 0; i--) {
    const r = landingRipples[i];
    r.scale += 0.09;
    r.opacity -= 0.032;
    r.mesh.scale.set(r.scale, r.scale, 1);
    r.mesh.material.opacity = Math.max(0, r.opacity);
    if (r.opacity <= 0) {
      scene.remove(r.mesh);
      landingRipples.splice(i, 1);
    }
  }

  if (isCameraZoomed && pawnMeshes[focusedPawnIndex]) {
    const pPos = pawnMeshes[focusedPawnIndex].position;
    const desiredTarget = new THREE.Vector3(pPos.x, pPos.y + 0.55, pPos.z);
    const desiredCamPos = new THREE.Vector3(pPos.x + 1.6, pPos.y + 3.4, pPos.z + 4.4);
    controls.target.lerp(desiredTarget, 0.08);
    camera.position.lerp(desiredCamPos, 0.08);
  } else if (isCameraReturning) {
    const cfg = getDefaultCameraConfig();
    controls.target.lerp(cfg.target, 0.07);
    camera.position.lerp(cfg.pos, 0.07);
    if (camera.position.distanceTo(cfg.pos) < 0.18) {
      isCameraReturning = false;
    }
  }

  if (shakeIntensity > 0.005) {
    camera.position.x += (Math.random() - 0.5) * shakeIntensity;
    camera.position.y += (Math.random() - 0.5) * shakeIntensity;
    shakeIntensity *= 0.88;
  }

  renderer.render(scene, camera);
}

function onCanvasClick(e) {
  if (isBusy || !players.length) return;
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  if (raycaster.intersectObject(diceMesh).length > 0 && !players[currentTurn].isBot) {
    handleRollDice();
  }
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (!isCameraZoomed) {
    resetCamera();
  }
}

// ============================================================================
// UI SETUP & ALUR PERMAINAN
// ============================================================================
function renderSetupInputs() {
  const container = document.getElementById("player-inputs");
  container.innerHTML = "";
  const count = selectedMode === "bot" ? 2 : Number(selectedMode);

  for (let i = 0; i < count; i++) {
    const preset = PLAYER_PRESETS[i];
    const isBot = selectedMode === "bot" && i === 1;
    const row = document.createElement("div");
    row.className = "player-input-row";
    row.innerHTML = `
      <div class="avatar-badge" style="border-color:${preset.color}">${preset.icon}</div>
      <input type="text" class="player-name-input" value="${isBot ? "Bot Pintar 🤖" : preset.defaultName}" ${isBot ? "readonly" : ""} data-idx="${i}" />
      <span class="hat-label">${preset.hat}</span>
    `;
    container.appendChild(row);
  }
}

function startGame() {
  stopVictoryFireworks();
  usedQuestionIds = [];
  const inputs = document.querySelectorAll(".player-name-input");
  players = Array.from(inputs).map((inp, i) => {
    const preset = PLAYER_PRESETS[i];
    return {
      ...preset,
      nama: inp.value.trim() || preset.defaultName,
      isBot: selectedMode === "bot" && i === 1,
      posisi: 0,
      poin: 0,
      streak: 0,
      perisai: false,
      hintsLeft: 2,
    };
  });

  currentTurn = 0;
  isBusy = false;
  document.getElementById("setup-modal").classList.add("hidden");
  document.getElementById("win-modal").classList.add("hidden");
  document.getElementById("player-hud").classList.remove("hidden");

  spawnPawns();
  updatePlayerHUD();
  updateTurnControls();
  setToast("Ketuk dadu 3D atau tombol untuk melempar.");
  playTone(520, 0.15);
}

function updatePlayerHUD() {
  const hud = document.getElementById("player-hud");
  hud.innerHTML = players
    .map(
      (p, i) => `
    <div class="player-chip ${i === currentTurn ? "active" : ""}" style="border-color:${i === currentTurn ? p.color : "transparent"}">
      <span class="chip-dot" style="background:${p.color}"></span>
      <span>${p.icon}</span>
      <span>${p.nama} ${p.perisai ? "🛡️" : ""}</span>
      <span class="chip-pos">${p.posisi === 0 ? "Mulai" : "#" + p.posisi}</span>
      <span class="chip-pts">${p.poin}p</span>
    </div>
  `
    )
    .join("");

  players.forEach((p, i) => {
    if (!pawnMeshes[i]) return;
    const shield = pawnMeshes[i].getObjectByName("shield");
    if (shield) shield.visible = Boolean(p.perisai);
    updatePawnLabel(pawnMeshes[i], p);
  });
}

function updateTurnControls() {
  const p = players[currentTurn];
  const btn = document.getElementById("btn-roll");
  btn.textContent = `🎲 Lempar dadu: ${p.nama}`;
  btn.disabled = isBusy || p.isBot;
}

function setToast(msg) {
  document.getElementById("status-toast").textContent = msg;
}

async function handleRollDice() {
  if (isBusy) return;
  isBusy = true;
  updateTurnControls();

  const player = players[currentTurn];
  setToast(`${player.nama} melempar dadu...`);
  isDiceRolling = true;
  playTone(300, 0.08, "triangle");

  const res = await fetch("/api/roll-dice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kategori: selectedCategory,
      used_ids: usedQuestionIds,
    }),
  });
  const data = await res.json();
  if (data.reset_used) usedQuestionIds = [];
  if (data.soal && data.soal.id) usedQuestionIds.push(data.soal.id);

  setTimeout(() => {
    isDiceRolling = false;
    currentDiceValue = data.dadu;
    currentQuiz = data.soal;
    diceTargetRot = getDiceRotationForValue(currentDiceValue);
    playTone(620, 0.12);

    if (player.isBot) {
      setToast(`${player.nama} mendapat dadu ${currentDiceValue} & sedang menjawab...`);
      setTimeout(() => openQuizModal(true), 900);
    } else {
      openQuizModal(false);
    }
  }, 850);
}

function openQuizModal(isBotTurn) {
  const player = players[currentTurn];
  hintUsedThisTurn = false;

  document.getElementById("quiz-turn-badge").textContent =
    `🎲 Dadu: ${currentDiceValue} · ${currentQuiz.kategori} · ${player.nama}`;
  document.getElementById("quiz-question").textContent = currentQuiz.pertanyaan;
  document.getElementById("quiz-feedback").classList.add("hidden");

  const hintBtn = document.getElementById("btn-hint-5050");
  hintBtn.textContent = `💡 50:50 (${player.hintsLeft})`;
  hintBtn.disabled = isBotTurn || player.hintsLeft <= 0;

  const optsContainer = document.getElementById("quiz-options");
  optsContainer.innerHTML = "";
  const letters = ["A", "B", "C", "D"];

  currentQuiz.opsi.forEach((teks, idx) => {
    const btn = document.createElement("button");
    btn.className = "quiz-opt-btn";
    btn.innerHTML = `<span class="opt-letter">${letters[idx]}</span><span>${teks}</span>`;
    if (!isBotTurn) btn.addEventListener("click", () => submitQuizAnswer(idx));
    else btn.disabled = true;
    optsContainer.appendChild(btn);
  });

  document.getElementById("quiz-modal").classList.remove("hidden");

  quizSecondsLeft = 20;
  updateTimerUI();
  clearInterval(quizTimerInterval);
  quizTimerInterval = setInterval(() => {
    quizSecondsLeft--;
    updateTimerUI();
    if (quizSecondsLeft <= 0) {
      clearInterval(quizTimerInterval);
      submitQuizAnswer(-1);
    }
  }, 1000);

  if (isBotTurn) {
    setTimeout(() => submitQuizAnswer(Math.floor(Math.random() * 4)), 1300);
  }
}

async function handleHint5050() {
  const player = players[currentTurn];
  if (hintUsedThisTurn || player.hintsLeft <= 0 || !currentQuiz) return;

  hintUsedThisTurn = true;
  player.hintsLeft--;
  const hintBtn = document.getElementById("btn-hint-5050");
  hintBtn.textContent = `💡 50:50 (${player.hintsLeft})`;
  hintBtn.disabled = true;

  const res = await fetch("/api/hint-5050", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ soal_id: currentQuiz.id }),
  });
  const data = await res.json();
  const buttons = document.querySelectorAll(".quiz-opt-btn");
  data.dihapus.forEach((idx) => {
    if (buttons[idx]) {
      buttons[idx].classList.add("eliminated");
      buttons[idx].disabled = true;
    }
  });
  playTone(680, 0.12);
}

function updateTimerUI() {
  document.getElementById("quiz-timer").textContent = `${quizSecondsLeft}d`;
  document.getElementById("timer-bar").style.width = `${(quizSecondsLeft / 20) * 100}%`;
}

async function submitQuizAnswer(chosenIndex) {
  clearInterval(quizTimerInterval);
  document.querySelectorAll(".quiz-opt-btn").forEach((b) => (b.disabled = true));
  document.getElementById("btn-hint-5050").disabled = true;

  const player = players[currentTurn];
  const res = await fetch("/api/submit-answer", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      soal_id: currentQuiz.id,
      jawaban: chosenIndex,
      posisi: player.posisi,
      dadu: currentDiceValue,
      sisa_waktu: quizSecondsLeft,
      streak: player.streak,
      perisai: player.perisai,
    }),
  });
  const result = await res.json();

  const buttons = document.querySelectorAll(".quiz-opt-btn");
  if (buttons[result.jawaban_benar]) buttons[result.jawaban_benar].classList.add("correct");
  if (!result.benar && chosenIndex >= 0 && buttons[chosenIndex]) buttons[chosenIndex].classList.add("wrong");

  const fb = document.getElementById("quiz-feedback");
  fb.classList.remove("hidden", "ok", "fail");
  if (result.benar) {
    fb.classList.add("ok");
    fb.textContent = `✅ MasyaAllah, Benar! Bidak maju ${currentDiceValue} petak. ${result.penjelasan}`;
    playTone(760, 0.16);
  } else {
    fb.classList.add("fail");
    fb.textContent = `❌ Belum tepat! Bidak tetap di tempat. ${result.penjelasan}`;
    playTone(210, 0.2, "sawtooth");
  }

  setTimeout(async () => {
    document.getElementById("quiz-modal").classList.add("hidden");

    player.poin += result.poin_didapat;
    player.streak = result.streak_baru;
    player.perisai = result.perisai_baru;

    if (result.benar) {
      focusedPawnIndex = currentTurn;
      isCameraReturning = false;
      isCameraZoomed = true;
      spawnConfettiBurst(pawnMeshes[currentTurn].position);
      setToast(`✅ ${player.nama} menjawab benar & maju ${currentDiceValue} kotak!`);
      await animatePawnAlongPath(currentTurn, result.jalur, result.posisi_akhir, result.peristiwa);
      player.posisi = result.posisi_akhir;
      if (result.pesan_spesial) setToast(result.pesan_spesial);
      setTimeout(() => {
        isCameraZoomed = false;
        isCameraReturning = true;
      }, 900);
    } else {
      setToast(`❌ ${player.nama} belum tepat, giliran berlanjut.`);
    }

    updatePlayerHUD();

    if (result.menang) {
      startVictoryFireworks();
      document.getElementById("win-title").textContent = `Alhamdulillah, ${player.nama} Menang!`;
      document.getElementById("win-desc").textContent = `Berhasil mencapai petak 100 dengan total ${player.poin} poin!`;
      document.getElementById("win-modal").classList.remove("hidden");
      isBusy = false;
      return;
    }

    if (!result.extra_turn) {
      currentTurn = (currentTurn + 1) % players.length;
    }

    isBusy = false;
    updatePlayerHUD();
    updateTurnControls();

    if (players[currentTurn].isBot) {
      setTimeout(() => handleRollDice(), 900);
    }
  }, 1500);
}

function animatePawnAlongPath(playerIdx, pathTiles, finalTile, eventType) {
  return new Promise((resolve) => {
    const pawn = pawnMeshes[playerIdx];
    const waypoints = pathTiles.slice(1).map((t) => tileToWorld(t, playerIdx));
    if (eventType === "tangga" || eventType === "ular") {
      waypoints.push(tileToWorld(finalTile, playerIdx));
    }

    let stepIdx = 0;
    function moveNext() {
      if (stepIdx >= waypoints.length) {
        if (eventType === "tangga") {
          setToast(`🪜 Alhamdulillah! ${players[playerIdx].nama} naik tangga ke #${finalTile}!`);
          playTone(880, 0.22);
        } else if (eventType === "ular") {
          shakeIntensity = 0.35;
          setToast(`🐍 Sabar! ${players[playerIdx].nama} turun ular ke #${finalTile}.`);
          playTone(180, 0.25, "sawtooth");
        }
        resolve();
        return;
      }

      const startPos = pawn.position.clone();
      const targetPos = waypoints[stepIdx];
      const startTime = performance.now();

      function tick(now) {
        const t = Math.min((now - startTime) / 280, 1);
        pawn.position.lerpVectors(startPos, targetPos, t);
        const baseY = startPos.y + (targetPos.y - startPos.y) * t;
        pawn.position.y = baseY + Math.sin(t * Math.PI) * 0.55;
        if (t < 1) requestAnimationFrame(tick);
        else {
          playTone(460 + stepIdx * 40, 0.06);
          spawnLandingRipple(targetPos, players[playerIdx].hex);
          stepIdx++;
          moveNext();
        }
      }
      requestAnimationFrame(tick);
    }
    moveNext();
  });
}

// ============================================================================
// LEADERBOARD
// ============================================================================
async function openLeaderboard() {
  const modal = document.getElementById("leaderboard-modal");
  const list = document.getElementById("leaderboard-list");

  if (!players || players.length === 0) {
    list.innerHTML = `
      <div class="lb-row" style="justify-content:center; text-align:center; padding:20px;">
        <div>
          <div style="font-weight:800; margin-bottom:4px;">Permainan Belum Dimulai</div>
          <div class="lb-meta">Klik tombol <b>✨ Mulai Petualangan 3D</b> terlebih dahulu untuk melihat peringkat &amp; analisis strategi.</div>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
    return;
  }

  list.innerHTML = `<div class="lb-row" style="justify-content:center;">Memuat peringkat...</div>`;
  modal.classList.remove("hidden");

  try {
    const res = await fetch("/api/leaderboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pemain: players }),
    });
    if (!res.ok) throw new Error("Gagal memuat peringkat");
    const data = await res.json();

    list.innerHTML = data.peringkat
      .map(
        (p, i) => `
      <div class="lb-row">
        <div class="lb-left">
          <span>#${i + 1}</span>
          <span>${p.icon}</span>
          <div>
            <div>${p.nama}</div>
            <div class="lb-meta">
              DP min. lemparan ke 100: <b>${p.dp_min_lemparan}x</b> · Greedy dadu terbaik: <b>${p.greedy_dadu}</b>
            </div>
          </div>
        </div>
        <div style="text-align:right">
          <div style="font-weight:900">${p.poin}p</div>
          <div class="lb-meta">Petak #${p.posisi}</div>
        </div>
      </div>
    `
      )
      .join("");
  } catch (err) {
    const sorted = [...players].sort((a, b) => b.posisi - a.posisi || b.poin - a.poin);
    list.innerHTML = sorted
      .map(
        (p, i) => `
      <div class="lb-row">
        <div class="lb-left">
          <span>#${i + 1}</span>
          <span>${p.icon}</span>
          <div><b>${p.nama}</b></div>
        </div>
        <div style="text-align:right">
          <div style="font-weight:900">${p.poin}p</div>
          <div class="lb-meta">Petak #${p.posisi}</div>
        </div>
      </div>
    `
      )
      .join("");
  }
}

// ============================================================================
// EVENT LISTENERS
// ============================================================================
document.querySelectorAll(".mode-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".mode-tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    selectedMode = tab.dataset.mode;
    renderSetupInputs();
  });
});

document.querySelectorAll(".cat-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".cat-tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    selectedCategory = tab.dataset.cat;
  });
});

document.getElementById("btn-start-game").addEventListener("click", startGame);
document.getElementById("btn-roll").addEventListener("click", handleRollDice);
document.getElementById("btn-reset-cam").addEventListener("click", resetCamera);
document.getElementById("btn-hint-5050").addEventListener("click", handleHint5050);
document.getElementById("btn-leaderboard").addEventListener("click", openLeaderboard);
document.getElementById("btn-close-lb").addEventListener("click", () => {
  document.getElementById("leaderboard-modal").classList.add("hidden");
});
document.getElementById("btn-guide").addEventListener("click", () => {
  document.getElementById("guide-modal").classList.remove("hidden");
});
document.getElementById("btn-close-guide").addEventListener("click", () => {
  document.getElementById("guide-modal").classList.add("hidden");
});
document.getElementById("btn-players").addEventListener("click", () => {
  document.getElementById("setup-modal").classList.remove("hidden");
});
document.getElementById("btn-play-again").addEventListener("click", () => {
  stopVictoryFireworks();
  document.getElementById("win-modal").classList.add("hidden");
  document.getElementById("setup-modal").classList.remove("hidden");
});
document.getElementById("btn-sound").addEventListener("click", (e) => {
  soundEnabled = !soundEnabled;
  e.target.textContent = soundEnabled ? "🔊" : "🔇";
});

renderSetupInputs();
init3D();
