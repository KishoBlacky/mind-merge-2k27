import * as THREE from 'three';

/**
 * Procedural Business Management & Mind Merge 2K27 Event 3D Asset Library.
 * All geometries and materials register into trackGeo/trackMat for clean disposal.
 */
export function buildBusinessEnvironment(trackGeo, trackMat, isMobile) {
  const palette = {
    gold: trackMat(new THREE.MeshStandardMaterial({
      color: '#D9B45C',
      emissive: '#3D2700',
      emissiveIntensity: 0.16,
      metalness: 0.92,
      roughness: 0.19,
      transparent: true,
      opacity: 0.62,
      envMapIntensity: 1.35,
    })),
    silver: trackMat(new THREE.MeshStandardMaterial({
      color: '#DCE3F5',
      metalness: 0.88,
      roughness: 0.22,
      transparent: true,
      opacity: 0.56,
      envMapIntensity: 1.25,
    })),
    titanium: trackMat(new THREE.MeshStandardMaterial({
      color: '#1A244D',
      metalness: 0.78,
      roughness: 0.28,
      transparent: true,
      opacity: 0.6,
      envMapIntensity: 1.15,
    })),
    sapphire: trackMat(new THREE.MeshStandardMaterial({
      color: '#397BFF',
      emissive: '#112E75',
      emissiveIntensity: 0.22,
      metalness: 0.82,
      roughness: 0.22,
      transparent: true,
      opacity: 0.54,
      envMapIntensity: 1.3,
    })),
    cyanGlow: trackMat(new THREE.MeshStandardMaterial({
      color: '#20D9FF',
      emissive: '#0B5A75',
      emissiveIntensity: 0.4,
      metalness: 0.65,
      roughness: 0.18,
      transparent: true,
      opacity: 0.52,
      envMapIntensity: 1.25,
    })),
    violet: trackMat(new THREE.MeshStandardMaterial({
      color: '#8B5CF6',
      emissive: '#291254',
      emissiveIntensity: 0.26,
      metalness: 0.72,
      roughness: 0.24,
      transparent: true,
      opacity: 0.5,
      envMapIntensity: 1.2,
    })),
    amber: trackMat(new THREE.MeshStandardMaterial({
      color: '#FF8A00',
      emissive: '#592800',
      emissiveIntensity: 0.24,
      metalness: 0.8,
      roughness: 0.22,
      transparent: true,
      opacity: 0.54,
      envMapIntensity: 1.25,
    })),
    crimsonGold: trackMat(new THREE.MeshStandardMaterial({
      color: '#C83E4D',
      emissive: '#420B13',
      emissiveIntensity: 0.2,
      metalness: 0.58,
      roughness: 0.26,
      transparent: true,
      opacity: 0.58,
      envMapIntensity: 1.2,
    })),
    glass: trackMat(new THREE.MeshPhysicalMaterial({
      color: '#8CC4FF',
      metalness: 0.08,
      roughness: 0.1,
      transmission: 0.68,
      transparent: true,
      opacity: 0.44,
      ior: 1.45,
      thickness: 0.9,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.3,
    })),
    bulbGlow: trackMat(new THREE.MeshPhysicalMaterial({
      color: '#FFE599',
      emissive: '#FFB347',
      emissiveIntensity: 0.45,
      metalness: 0.05,
      roughness: 0.12,
      transmission: 0.55,
      transparent: true,
      opacity: 0.54,
      clearcoat: 1,
      envMapIntensity: 1.2,
    })),
  };

  const addShadows = (group) => {
    group.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return group;
  };

  // 1. Golden Winner Trophy (Mind Merge Championship / Best CEO)
  const createTrophy = () => {
    const g = new THREE.Group();
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.54, 0.0),
      new THREE.Vector2(0.54, 0.14),
      new THREE.Vector2(0.36, 0.22),
      new THREE.Vector2(0.16, 0.46),
      new THREE.Vector2(0.14, 0.72),
      new THREE.Vector2(0.46, 0.96),
      new THREE.Vector2(0.62, 1.48),
      new THREE.Vector2(0.66, 1.72),
      new THREE.Vector2(0.56, 1.72),
      new THREE.Vector2(0.5, 1.44),
      new THREE.Vector2(0.0, 1.15),
    ];
    const cup = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(pts, 28)), palette.gold);
    cup.position.y = -0.82;
    g.add(cup);

    const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.58, 0.64, 0.18, 24)), palette.titanium);
    plinth.position.y = -0.9;
    g.add(plinth);

    const handleGeo = trackGeo(new THREE.TorusGeometry(0.28, 0.04, 10, 24, Math.PI * 1.15));
    const hLeft = new THREE.Mesh(handleGeo, palette.gold);
    hLeft.position.set(-0.56, 0.52, 0);
    hLeft.rotation.z = Math.PI * 0.48;
    const hRight = new THREE.Mesh(handleGeo, palette.gold);
    hRight.position.set(0.56, 0.52, 0);
    hRight.rotation.z = -Math.PI * 0.48;
    hRight.rotation.y = Math.PI;
    g.add(hLeft, hRight);

    return addShadows(g);
  };

  // 2. Best CEO Crown
  const createCrown = () => {
    const g = new THREE.Group();
    const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.62, 0.56, 0.26, 24, 1, true)), palette.gold);
    band.position.y = -0.15;
    g.add(band);

    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.58, 0.04, 10, 28)), palette.silver);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.26;
    g.add(rim);

    const spireGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.56, 4));
    const jewelGeo = trackGeo(new THREE.SphereGeometry(0.065, 12, 12));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spire = new THREE.Mesh(spireGeo, palette.gold);
      spire.position.set(Math.cos(a) * 0.54, 0.22, Math.sin(a) * 0.54);
      spire.rotation.y = -a;
      spire.rotation.z = -0.16;
      const jewel = new THREE.Mesh(jewelGeo, i % 2 === 0 ? palette.cyanGlow : palette.amber);
      jewel.position.set(Math.cos(a) * 0.58, 0.52, Math.sin(a) * 0.58);
      g.add(spire, jewel);
    }
    return addShadows(g);
  };

  // 3. Golden Business Briefcase
  const createBriefcase = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.96, 0.42)), palette.gold);
    g.add(body);

    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.46, 0.08, 0.46)), palette.titanium);
    trim.position.y = 0.14;
    g.add(trim);

    const claspGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.16, 0.48));
    [-0.36, 0.36].forEach((x) => {
      const clasp = new THREE.Mesh(claspGeo, palette.silver);
      clasp.position.set(x, 0.14, 0);
      g.add(clasp);
    });

    const handle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.04, 10, 24, Math.PI)), palette.silver);
    handle.position.set(0, 0.48, 0);
    g.add(handle);

    return addShadows(g);
  };

  // 4. Growing Business Financial Graph & 3D Charts
  const createBusinessGraph = () => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.68, 0.08, 0.52)), palette.glass);
    base.position.y = -0.58;
    g.add(base);

    const bars = [
      { x: -0.54, h: 0.42, mat: palette.sapphire },
      { x: -0.18, h: 0.68, mat: palette.violet },
      { x: 0.18, h: 0.95, mat: palette.cyanGlow },
      { x: 0.54, h: 1.24, mat: palette.gold },
    ];
    bars.forEach((b) => {
      const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, b.h, 0.22)), b.mat);
      mesh.position.set(b.x, -0.54 + b.h / 2, 0);
      g.add(mesh);
    });

    const arrowShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.38, 12)), palette.amber);
    arrowShaft.position.set(0, 0.18, 0.18);
    arrowShaft.rotation.z = -Math.PI * 0.33;
    const arrowHead = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.1, 0.24, 12)), palette.amber);
    arrowHead.position.set(0.62, 0.55, 0.18);
    arrowHead.rotation.z = -Math.PI * 0.33;
    g.add(arrowShaft, arrowHead);

    return addShadows(g);
  };

  // 5. 3D Marketing Megaphone (AdSpark / Best Marketer)
  const createMegaphone = () => {
    const g = new THREE.Group();
    const hornPts = [
      new THREE.Vector2(0.16, 0.0),
      new THREE.Vector2(0.24, 0.35),
      new THREE.Vector2(0.58, 1.05),
      new THREE.Vector2(0.53, 1.05),
      new THREE.Vector2(0.2, 0.35),
      new THREE.Vector2(0.13, 0.0),
    ];
    const horn = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(hornPts, 24)), palette.silver);
    horn.rotation.z = -Math.PI / 2;
    horn.position.x = -0.35;
    g.add(horn);

    const lip = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.56, 0.036, 10, 28)), palette.gold);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = 0.7;
    g.add(lip);

    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.17, 0.44, 20)), palette.sapphire);
    body.rotation.z = Math.PI / 2;
    body.position.x = -0.45;
    g.add(body);

    const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.44, 0.12)), palette.titanium);
    grip.position.set(-0.22, -0.34, 0);
    grip.rotation.z = 0.22;
    g.add(grip);

    return addShadows(g);
  };

  // 6. Creative & Innovation Light Bulb
  const createLightBulb = () => {
    const g = new THREE.Group();
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.46, 24, 24)), palette.bulbGlow);
    bulb.position.y = 0.28;
    g.add(bulb);

    const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.2, 0.24, 20)), palette.bulbGlow);
    collar.position.y = -0.14;
    g.add(collar);

    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.16, 0.3, 18)), palette.gold);
    base.position.y = -0.38;
    g.add(base);

    const filament = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.13, 0.022, 8, 18)), palette.amber);
    filament.position.y = 0.28;
    g.add(filament);

    return addShadows(g);
  };

  // 7. Auction Gavel & Sound Block (Business Auction / IPL Auction)
  const createAuctionGavel = () => {
    const g = new THREE.Group();
    const head = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.23, 0.23, 0.78, 22)), palette.gold);
    head.rotation.z = Math.PI / 2;
    head.position.set(0.18, 0.26, 0);
    g.add(head);

    const bandGeo = trackGeo(new THREE.CylinderGeometry(0.245, 0.245, 0.08, 22));
    [-0.14, 0.5].forEach((x) => {
      const band = new THREE.Mesh(bandGeo, palette.silver);
      band.rotation.z = Math.PI / 2;
      band.position.set(x, 0.26, 0);
      g.add(band);
    });

    const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.07, 1.08, 14)), palette.titanium);
    handle.rotation.z = Math.PI * 0.22;
    handle.position.set(-0.22, -0.1, 0);
    g.add(handle);

    const block = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.52, 0.58, 0.18, 24)), palette.sapphire);
    block.position.set(0.22, -0.58, 0);
    g.add(block);

    return addShadows(g);
  };

  // 8. Cricket Bat & Ball (IPL Auction)
  const createCricketSet = () => {
    const g = new THREE.Group();
    const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 1.24, 0.11)), palette.gold);
    blade.position.y = -0.18;
    const shoulder = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 0.55, 14)), palette.titanium);
    shoulder.position.y = 0.7;
    const gripBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.14, 14)), palette.cyanGlow);
    gripBand.position.y = 0.84;
    g.add(blade, shoulder, gripBand);

    const ball = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 22, 22)), palette.crimsonGold);
    ball.position.set(0.42, -0.32, 0.16);
    const seam = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.222, 0.015, 8, 28)), palette.gold);
    seam.position.copy(ball.position);
    seam.rotation.set(0.6, 0.4, 0);
    g.add(ball, seam);

    return addShadows(g);
  };

  // 9. Currency Coins Stack & Floating Coin
  const createCoins = () => {
    const g = new THREE.Group();
    const coinGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 24));
    const rimGeo = trackGeo(new THREE.TorusGeometry(0.3, 0.018, 8, 24));
    for (let i = 0; i < 4; i++) {
      const coin = new THREE.Mesh(coinGeo, i % 2 === 0 ? palette.gold : palette.amber);
      coin.position.set((i % 2) * 0.05, -0.35 + i * 0.1, 0);
      g.add(coin);
    }
    const heroCoin = new THREE.Mesh(coinGeo, palette.gold);
    heroCoin.position.set(0.18, 0.36, 0.1);
    heroCoin.rotation.set(0.95, 0.35, 0.25);
    const rim = new THREE.Mesh(rimGeo, palette.silver);
    rim.rotation.x = Math.PI / 2;
    heroCoin.add(rim);
    g.add(heroCoin);

    return addShadows(g);
  };

  // 10. Target Board & Executive Arrow
  const createTargetBoard = () => {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.72, 0.72, 0.08, 28)), palette.sapphire);
    outer.rotation.x = Math.PI / 2;
    const mid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.48, 0.1, 24)), palette.silver);
    mid.rotation.x = Math.PI / 2;
    const bull = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 22)), palette.amber);
    bull.rotation.x = Math.PI / 2;
    g.add(outer, mid, bull);

    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 10)), palette.gold);
    shaft.rotation.set(Math.PI * 0.42, 0, -0.2);
    shaft.position.set(0.08, 0.06, 0.42);
    g.add(shaft);

    return addShadows(g);
  };

  // 11. Premium Calculator
  const createCalculator = () => {
    const g = new THREE.Group();
    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 1.24, 0.14)), palette.titanium);
    g.add(chassis);
    const screen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.26, 0.16)), palette.cyanGlow);
    screen.position.y = 0.36;
    g.add(screen);

    const keyGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.14, 0.16));
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const key = new THREE.Mesh(keyGeo, row === 0 && col === 2 ? palette.amber : palette.silver);
        key.position.set(-0.22 + col * 0.22, 0.06 - row * 0.22, 0.01);
        g.add(key);
      }
    }
    return addShadows(g);
  };

  // 12. Colorful Design Palette (Content Creation / Poster / Meme Creation)
  const createDesignPalette = () => {
    const g = new THREE.Group();
    const board = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.72, 0.72, 0.08, 28)), palette.glass);
    board.scale.set(1.15, 1, 0.88);
    board.rotation.x = Math.PI / 2;
    g.add(board);

    const paintDots = [
      { x: -0.4, y: 0.22, mat: palette.cyanGlow },
      { x: -0.1, y: 0.4, mat: palette.sapphire },
      { x: 0.26, y: 0.32, mat: palette.violet },
      { x: 0.44, y: 0.04, mat: palette.amber },
      { x: 0.22, y: -0.28, mat: palette.crimsonGold },
    ];
    const dabGeo = trackGeo(new THREE.SphereGeometry(0.11, 14, 14));
    paintDots.forEach((d) => {
      const dab = new THREE.Mesh(dabGeo, d.mat);
      dab.scale.set(1, 1, 0.45);
      dab.position.set(d.x, d.y, 0.06);
      g.add(dab);
    });

    const stylus = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.045, 1.35, 12)), palette.gold);
    stylus.rotation.z = -0.68;
    stylus.position.set(0.18, -0.05, 0.14);
    g.add(stylus);

    return addShadows(g);
  };

  // 13. Stage Microphone & Winner Medal
  const createMicrophone = () => {
    const g = new THREE.Group();
    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 18, 18)), palette.silver);
    head.position.y = 0.48;
    const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.19, 0.03, 8, 22)), palette.gold);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.28;
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.08, 0.92, 18)), palette.titanium);
    stem.position.y = -0.18;
    g.add(head, collar, stem);
    return addShadows(g);
  };

  const createMedal = () => {
    const g = new THREE.Group();
    const coin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 24)), palette.gold);
    coin.rotation.x = Math.PI / 2;
    coin.position.y = -0.24;
    const inner = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.025, 8, 22)), palette.amber);
    inner.position.set(0, -0.24, 0.045);

    const strapGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.72, 0.04));
    const sLeft = new THREE.Mesh(strapGeo, palette.sapphire);
    sLeft.position.set(-0.18, 0.34, 0);
    sLeft.rotation.z = 0.32;
    const sRight = new THREE.Mesh(strapGeo, palette.sapphire);
    sRight.position.set(0.18, 0.34, 0);
    sRight.rotation.z = -0.32;
    g.add(coin, inner, sLeft, sRight);
    return addShadows(g);
  };

  // 14. Presentation Screen (Deep background pitch stage)
  const createPresentationScreen = () => {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 1.24, 0.06)), palette.titanium);
    const display = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 1.04, 0.08)), palette.glass);
    g.add(frame, display);

    [0.24, 0.42, 0.62].forEach((h, idx) => {
      const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, h, 0.1)), idx === 2 ? palette.gold : palette.cyanGlow);
      bar.position.set(-0.36 + idx * 0.36, -0.35 + h / 2, 0.02);
      g.add(bar);
    });
    return addShadows(g);
  };

  // 15. Business Handshake Emblem (Sculpted geometric interlocking executive cuffs + seal)
  const createHandshakeEmblem = () => {
    const g = new THREE.Group();
    const seal = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.68, 0.032, 12, 36)), palette.gold);
    g.add(seal);

    const cuffGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.24, 0.16));
    const leftCuff = new THREE.Mesh(cuffGeo, palette.sapphire);
    leftCuff.position.set(-0.26, 0.06, 0);
    leftCuff.rotation.z = -0.42;

    const rightCuff = new THREE.Mesh(cuffGeo, palette.gold);
    rightCuff.position.set(0.26, 0.06, 0.04);
    rightCuff.rotation.z = 0.42;

    const claspCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.22, 0)), palette.silver);
    claspCore.scale.set(1.2, 0.85, 0.7);
    claspCore.position.set(0, -0.02, 0.04);

    g.add(leftCuff, rightCuff, claspCore);
    return addShadows(g);
  };

  const spreadX = isMobile ? 0.44 : 1.18;

  // Carefully positioned along outer margins & deep background so center content stays completely clean
  const specs = [
    { build: createTrophy, pos: [6.5 * spreadX, 2.55, -4.0], scale: 0.76, rotY: 0.14, rotX: 0.02, rotZ: 0.02, ampY: 0.2, phase: 0.3, depth: 0.5 },
    { build: createCrown, pos: [-6.4 * spreadX, 3.0, -4.6], scale: 0.7, rotY: -0.15, rotX: 0.03, rotZ: 0.02, ampY: 0.18, phase: 1.4, depth: 0.46 },
    { build: createBriefcase, pos: [-6.8 * spreadX, -0.55, -5.0], scale: 0.72, rotY: 0.12, rotX: 0.03, rotZ: -0.02, ampY: 0.22, phase: 2.2, depth: 0.42 },
    { build: createBusinessGraph, pos: [6.4 * spreadX, -2.25, -4.8], scale: 0.78, rotY: -0.1, rotX: 0.02, rotZ: 0.01, ampY: 0.18, phase: 0.8, depth: 0.44 },
    { build: createMegaphone, pos: [6.9 * spreadX, 0.25, -6.2], scale: 0.72, rotY: -0.16, rotX: 0.04, rotZ: 0.02, ampY: 0.22, phase: 3.3, depth: 0.34 },
    { build: createAuctionGavel, pos: [-6.2 * spreadX, -3.1, -4.4], scale: 0.74, rotY: 0.14, rotX: 0.04, rotZ: 0.02, ampY: 0.2, phase: 4.2, depth: 0.44 },
    { build: createCricketSet, pos: [5.1 * spreadX, -3.55, -6.4], scale: 0.72, rotY: -0.13, rotX: 0.03, rotZ: -0.03, ampY: 0.22, phase: 5.1, depth: 0.32 },

    // Desktop-only outer & deep atmospheric assets (reduced complexity on mobile)
    { build: createLightBulb, pos: [-4.3 * spreadX, 3.8, -8.2], scale: 0.74, rotY: 0.11, rotX: 0.02, rotZ: 0.02, ampY: 0.2, phase: 1.9, depth: 0.24, desktopOnly: true },
    { build: createTargetBoard, pos: [4.2 * spreadX, 3.85, -8.6], scale: 0.74, rotY: -0.12, rotX: 0.03, rotZ: 0.01, ampY: 0.18, phase: 2.8, depth: 0.22, desktopOnly: true },
    { build: createCoins, pos: [7.1 * spreadX, -3.3, -7.2], scale: 0.74, rotY: 0.16, rotX: 0.02, rotZ: 0.02, ampY: 0.22, phase: 0.5, depth: 0.28, desktopOnly: true },
    { build: createCalculator, pos: [-7.0 * spreadX, 1.45, -7.8], scale: 0.68, rotY: 0.1, rotX: 0.03, rotZ: -0.02, ampY: 0.18, phase: 3.9, depth: 0.26, desktopOnly: true },
    { build: createDesignPalette, pos: [-3.9 * spreadX, -3.65, -7.6], scale: 0.74, rotY: -0.14, rotX: 0.03, rotZ: 0.02, ampY: 0.2, phase: 2.5, depth: 0.28, desktopOnly: true },
    { build: createMicrophone, pos: [2.1 * spreadX, 4.05, -10.2], scale: 0.68, rotY: 0.12, rotX: 0.02, rotZ: 0.02, ampY: 0.16, phase: 4.8, depth: 0.18, desktopOnly: true },
    { build: createMedal, pos: [-2.0 * spreadX, 4.05, -10.4], scale: 0.7, rotY: -0.11, rotX: 0.02, rotZ: 0.01, ampY: 0.16, phase: 1.1, depth: 0.18, desktopOnly: true },
    { build: createPresentationScreen, pos: [-1.5 * spreadX, -4.05, -11.4], scale: 0.8, rotY: 0.07, rotX: 0.01, rotZ: 0.01, ampY: 0.14, phase: 3.5, depth: 0.14, desktopOnly: true },
    { build: createHandshakeEmblem, pos: [1.7 * spreadX, -4.1, -11.0], scale: 0.74, rotY: -0.09, rotX: 0.02, rotZ: 0.01, ampY: 0.14, phase: 5.5, depth: 0.16, desktopOnly: true },
  ];

  const activeSpecs = isMobile ? specs.filter((s) => !s.desktopOnly) : specs;
  return activeSpecs.map((spec) => {
    const obj = spec.build();
    obj.position.set(...spec.pos);
    obj.scale.setScalar(spec.scale * (isMobile ? 0.76 : 1));
    obj.rotation.set(0.22, spec.phase * 0.4, 0.08);
    obj.userData = {
      baseX: spec.pos[0],
      baseY: spec.pos[1],
      baseZ: spec.pos[2],
      ampY: spec.ampY,
      ampX: 0.1,
      speed: 0.34,
      phase: spec.phase,
      rotX: spec.rotX,
      rotY: spec.rotY,
      rotZ: spec.rotZ,
      depth: spec.depth,
    };
    return obj;
  });
}
