import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildBusinessEnvironment } from './businessObjects3D';

const DESKTOP_PARTICLES = 56;
const MOBILE_PARTICLES = 28;

/** Builds an offscreen radial bokeh texture once for subtle atmospheric depth particles. */
function createGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(220, 235, 255, 0.72)');
  grad.addColorStop(0.65, 'rgba(57, 123, 255, 0.18)');
  grad.addColorStop(1, 'rgba(8, 11, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/** Synthesizes an executive-summit dark studio environment map for metallic & glass reflections. */
function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#080B1C');

  const panelGeo = new THREE.PlaneGeometry(14, 14);
  const panels = [
    { color: '#397BFF', intensity: 2.2, pos: [10, 6, 8], look: [0, 0, 0] },
    { color: '#20D9FF', intensity: 1.8, pos: [-9, 8, 6], look: [0, 0, 0] },
    { color: '#8B5CF6', intensity: 1.7, pos: [-8, -6, 7], look: [0, 0, 0] },
    { color: '#FF8A00', intensity: 1.45, pos: [8, -5, -4], look: [0, 0, 0] },
  ];

  const tempMats = panels.map((p) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color).multiplyScalar(p.intensity),
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(panelGeo, mat);
    m.position.set(...p.pos);
    m.lookAt(...p.look);
    envScene.add(m);
    return mat;
  });

  const envTarget = pmrem.fromScene(envScene, 0.04);
  panelGeo.dispose();
  tempMats.forEach((m) => m.dispose());
  pmrem.dispose();
  return envTarget;
}

export default function BackgroundScene3D({ onFallback }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      if (onFallback) onFallback();
      return undefined;
    }

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointerQuery = window.matchMedia('(pointer: fine)');

    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;
    const isMobile = width < 768;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isMobile;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#080B1C', 0.032);

    const envTarget = createStudioEnvironment(renderer);
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 60);
    camera.position.set(0, 0, isMobile ? 15.2 : 12.6);

    // Executive summit ambient, cool key & gold rim lighting
    const ambient = new THREE.AmbientLight('#9CB8F5', 0.62);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#8CE0FF', 2.0);
    keyLight.position.set(8, 9, 10);
    if (!isMobile) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 36;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const violetFill = new THREE.PointLight('#8B5CF6', 2.3, 34, 1.5);
    violetFill.position.set(-9, -4, 4);
    scene.add(violetFill);

    const goldRim = new THREE.PointLight('#FFB347', 1.85, 30, 1.5);
    goldRim.position.set(7, -6, 4);
    scene.add(goldRim);

    const geometries = [];
    const materials = [];
    const textures = [];
    const trackGeo = (g) => { geometries.push(g); return g; };
    const trackMat = (m) => { materials.push(m); return m; };

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // Populate curated Business Management, Marketing & Mind Merge 2K27 Event 3D Assets
    const animatedItems = buildBusinessEnvironment(trackGeo, trackMat, isMobile);
    animatedItems.forEach((item) => worldGroup.add(item));

    // Subtle atmospheric particles (reduced count on mobile)
    const particleCount = isMobile ? MOBILE_PARTICLES : DESKTOP_PARTICLES;
    const particleGeo = trackGeo(new THREE.BufferGeometry());
    const pPositions = new Float32Array(particleCount * 3);
    const pColors = new Float32Array(particleCount * 3);
    const palette = [
      new THREE.Color('#D9B45C'),
      new THREE.Color('#20D9FF'),
      new THREE.Color('#397BFF'),
      new THREE.Color('#8B5CF6'),
      new THREE.Color('#DCE3F5'),
    ];

    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 24;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 14;
      pPositions[i * 3 + 2] = -3 - Math.random() * 13;

      const c = palette[i % palette.length];
      pColors[i * 3] = c.r;
      pColors[i * 3 + 1] = c.g;
      pColors[i * 3 + 2] = c.b;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));

    const glowTex = createGlowTexture();
    if (glowTex) textures.push(glowTex);

    const particleMat = trackMat(new THREE.PointsMaterial({
      size: isMobile ? 0.14 : 0.17,
      map: glowTex || null,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));

    const particles = new THREE.Points(particleGeo, particleMat);
    worldGroup.add(particles);

    // Interaction & animation state
    let pointerEnabled = finePointerQuery.matches && window.innerWidth >= 768 && !reducedMotionQuery.matches;
    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;

    const onPointerMove = (e) => {
      if (!pointerEnabled) return;
      targetMouseX = (e.clientX / window.innerWidth) * 2 - 1;
      targetMouseY = -((e.clientY / window.innerHeight) * 2 - 1);
    };

    const onResize = () => {
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      const mobileNow = w < 768;
      pointerEnabled = finePointerQuery.matches && w >= 768 && !reducedMotionQuery.matches;
      if (!pointerEnabled) {
        targetMouseX = 0;
        targetMouseY = 0;
      }
      camera.aspect = w / h;
      camera.position.z = mobileNow ? 15.2 : 12.6;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileNow ? 1.25 : 1.5));
      renderer.setSize(w, h);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    let rafId = 0;
    let disposed = false;
    const clock = new THREE.Clock();
    let elapsed = 0;

    const renderFrame = (dt) => {
      elapsed += dt;

      smoothMouseX += (targetMouseX - smoothMouseX) * 0.042;
      smoothMouseY += (targetMouseY - smoothMouseY) * 0.042;

      camera.position.x = smoothMouseX * 0.6;
      camera.position.y = smoothMouseY * 0.38;
      camera.lookAt(0, 0, -4);

      worldGroup.rotation.y = smoothMouseX * 0.03;
      worldGroup.rotation.x = -smoothMouseY * 0.02;

      for (let i = 0; i < animatedItems.length; i++) {
        const obj = animatedItems[i];
        const d = obj.userData;
        const floatT = elapsed * d.speed + d.phase;
        obj.position.y = d.baseY + Math.sin(floatT) * d.ampY + smoothMouseY * d.depth * 0.52;
        obj.position.x = d.baseX + Math.cos(floatT * 0.72) * d.ampX + smoothMouseX * d.depth * 0.7;
        obj.rotation.x += dt * d.rotX;
        obj.rotation.y += dt * d.rotY;
        obj.rotation.z += dt * d.rotZ;
      }

      const posAttr = particleGeo.attributes.position;
      for (let i = 0; i < particleCount; i++) {
        let y = posAttr.getY(i) + dt * (0.08 + (i % 4) * 0.018);
        if (y > 7) y = -7;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
      particles.rotation.y = elapsed * 0.012 + smoothMouseX * 0.03;

      renderer.render(scene, camera);
    };

    const tick = () => {
      if (disposed || document.hidden || reducedMotionQuery.matches) {
        rafId = 0;
        return;
      }
      const dt = Math.min(clock.getDelta(), 0.05);
      renderFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (disposed || reducedMotionQuery.matches) return;
      clock.getDelta();
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        startLoop();
      }
    };

    const onReducedMotionChange = () => {
      pointerEnabled = finePointerQuery.matches && window.innerWidth >= 768 && !reducedMotionQuery.matches;
      if (reducedMotionQuery.matches) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        targetMouseX = 0;
        targetMouseY = 0;
        smoothMouseX = 0;
        smoothMouseY = 0;
        renderFrame(0);
      } else {
        startLoop();
      }
    };

    const onContextLost = (e) => {
      e.preventDefault();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (onFallback) onFallback();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    reducedMotionQuery.addEventListener?.('change', onReducedMotionChange);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    renderFrame(0);
    if (!reducedMotionQuery.matches && !document.hidden) {
      startLoop();
    }

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reducedMotionQuery.removeEventListener?.('change', onReducedMotionChange);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [onFallback]);

  return <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />;
}
