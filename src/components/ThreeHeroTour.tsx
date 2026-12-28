import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { PortfolioProject } from "../types";

interface ThreeHeroTourProps {
  projects: PortfolioProject[];
  isDark: boolean;
}

interface TourStepCopy {
  number: string;
  tag: string;
  title: string;
  description: string;
  align: "left" | "right";
}

const TOUR_STEPS: TourStepCopy[] = [
  {
    number: "01",
    tag: "Ekosistem Terpadu",
    title: "Satu Etalase untuk Beragam Alur Operasional",
    description:
      "Mulai dari pemantauan tim lapangan, inventori gudang, distribusi produk, hingga manajemen studio acara tersusun rapi dalam satu ekosistem yang saling melengkapi.",
    align: "left",
  },
  {
    number: "02",
    tag: "Interaktif Langsung",
    title: "Buka dan Coba Aplikasi Penuh di Browser",
    description:
      "Setiap workspace dapat langsung dijalankan dengan tampilan nyata, navigasi lengkap, dan interaksi instan tanpa perlu instalasi tambahan di perangkat Anda.",
    align: "right",
  },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function createScreenCanvasTexture(
  title: string,
  accent: string,
  coverUrl?: string,
): { texture: THREE.CanvasTexture; dispose: () => void } {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 460;
  const ctx = canvas.getContext("2d");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const drawFallback = () => {
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, "#0f172a");
    grad.addColorStop(1, "#1e293b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle accent glow
    const glow = ctx.createRadialGradient(560, 120, 20, 560, 120, 320);
    glow.addColorStop(0, `${accent}66`);
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top window chrome bar
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(0, 0, canvas.width, 44);
    ["#ef4444", "#f59e0b", "#10b981"].forEach((dotColor, i) => {
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(26 + i * 20, 22, 5.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Title pill
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = "600 22px Inter, system-ui, sans-serif";
    ctx.fillText(title, 36, 98);

    // Synthetic dashboard cards
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(36, 124, 210, 110);
    ctx.fillRect(268, 124, 210, 110);
    ctx.fillRect(500, 124, 232, 110);

    ctx.fillStyle = accent;
    ctx.fillRect(36, 256, 696, 164);
    ctx.fillStyle = "rgba(15,23,42,0.72)";
    ctx.fillRect(38, 258, 692, 160);

    // Clean chart curve
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, 384);
    ctx.bezierCurveTo(180, 360, 260, 290, 380, 322);
    ctx.bezierCurveTo(490, 350, 590, 272, 704, 292);
    ctx.stroke();

    texture.needsUpdate = true;
  };

  drawFallback();

  let cancelled = false;
  if (coverUrl && ctx) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Cover-fit image cleanly inside the 3D screen
      const imgRatio = img.width / Math.max(1, img.height);
      const canvasRatio = canvas.width / canvas.height;
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;
      if (imgRatio > canvasRatio) {
        sw = img.height * canvasRatio;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / canvasRatio;
        sy = (img.height - sh) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

      // Subtle glossy top bar + bottom label gradient
      const bottomShade = ctx.createLinearGradient(0, canvas.height - 86, 0, canvas.height);
      bottomShade.addColorStop(0, "rgba(15, 23, 42, 0)");
      bottomShade.addColorStop(1, "rgba(15, 23, 42, 0.72)");
      ctx.fillStyle = bottomShade;
      ctx.fillRect(0, canvas.height - 86, canvas.width, 86);

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(32, canvas.height - 28, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.font = "600 20px Inter, system-ui, sans-serif";
      ctx.fillText(title, 48, canvas.height - 21);

      texture.needsUpdate = true;
    };
    img.src = coverUrl;
  }

  return {
    texture,
    dispose: () => {
      cancelled = true;
      texture.dispose();
    },
  };
}

export function ThreeHeroTour({ projects, isDark }: ThreeHeroTourProps) {
  const trackRef = useRef<HTMLElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const [activeStage, setActiveStage] = useState<0 | 1 | 2>(0);
  const [heroFade, setHeroFade] = useState(0);
  const [tour1Strength, setTour1Strength] = useState(0);
  const [tour2Strength, setTour2Strength] = useState(0);
  const [modelLoaded, setModelLoaded] = useState(false);

  const featuredScreens = useMemo(() => {
    const first = projects[0];
    const second = projects[1] || first;
    const third = projects[2] || second || first;
    return { core: first, left: second, right: third };
  }, [projects]);

  // Track scroll progress across the sticky 3D stage
  useEffect(() => {
    let raf = 0;

    const updateFromScroll = () => {
      raf = 0;
      const track = trackRef.current;
      if (!track) return;

      const navOffset = 68;
      const rect = track.getBoundingClientRect();
      const maxScroll = Math.max(1, track.offsetHeight - (window.innerHeight - navOffset));
      const p = clamp01((navOffset - rect.top) / maxScroll);
      progressRef.current = p;

      const nextHeroFade = smoothstep(0.05, 0.23, p);
      const t1In = smoothstep(0.22, 0.34, p);
      const t1Out = 1 - smoothstep(0.55, 0.65, p);
      const nextTour1 = clamp01(t1In * t1Out);

      const t2In = smoothstep(0.64, 0.76, p);
      const nextTour2 = clamp01(t2In);

      setHeroFade(nextHeroFade);
      setTour1Strength(nextTour1);
      setTour2Strength(nextTour2);
      setActiveStage(p < 0.25 ? 0 : p < 0.63 ? 1 : 2);
    };

    const scheduleUpdate = () => {
      if (!raf) raf = window.requestAnimationFrame(updateFromScroll);
    };

    updateFromScroll();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);

  // Initialize Three.js WebGL stage & load Blender-compatible GLB model
  useEffect(() => {
    const host = canvasHostRef.current;
    const track = trackRef.current;
    if (!host || !track) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDarkRef.current ? 1.24 : 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      36,
      (host.clientWidth || window.innerWidth) / Math.max(1, host.clientHeight || window.innerHeight),
      0.1,
      50,
    );
    camera.position.set(0, 0.52, 6.2);

    // Studio IBL reflections for realistic glass & brushed aluminum mirror sheen
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Studio three-point lighting + gliding specular accent light
    const ambient = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
    keyLight.position.set(4.5, 6.5, 5.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLight.position.set(-5.2, 2.8, -3.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x6366f1, 0.9);
    fillLight.position.set(4.2, -2.5, 3.2);
    scene.add(fillLight);

    const specularSweepLight = new THREE.PointLight(0xe0f2fe, 2.6, 12, 1.5);
    specularSweepLight.position.set(0, 2.4, 3.6);
    scene.add(specularSweepLight);

    // Build screen textures from actual portfolio projects
    const texDisposers: Array<() => void> = [];
    const coreScreenTex = createScreenCanvasTexture(
      featuredScreens.core?.name || "Daysheet Workspace",
      featuredScreens.core?.accent || "#2563eb",
      featuredScreens.core?.cover,
    );
    const leftScreenTex = createScreenCanvasTexture(
      featuredScreens.left?.name || "StokRuang",
      featuredScreens.left?.accent || "#0d9488",
      featuredScreens.left?.cover,
    );
    const rightScreenTex = createScreenCanvasTexture(
      featuredScreens.right?.name || "Studio Acara",
      featuredScreens.right?.accent || "#4f46e5",
      featuredScreens.right?.cover,
    );
    texDisposers.push(coreScreenTex.dispose, leftScreenTex.dispose, rightScreenTex.dispose);

    // Named part handles inside the loaded GLB model
    interface ModelParts {
      root: THREE.Object3D;
      pedestal: THREE.Object3D | null;
      coreGroup: THREE.Object3D | null;
      leftWing: THREE.Object3D | null;
      rightWing: THREE.Object3D | null;
      innerRing: THREE.Object3D | null;
      outerRing: THREE.Object3D | null;
      prism: THREE.Object3D | null;
      tiles: THREE.Object3D[];
      basePositions: Map<THREE.Object3D, THREE.Vector3>;
    }

    let parts: ModelParts | null = null;
    let disposed = false;

    const loader = new GLTFLoader();
    loader.load(
      "/models/daysheet-hub.glb",
      (gltf) => {
        if (disposed) return;

        const model = gltf.scene;
        const basePositions = new Map<THREE.Object3D, THREE.Vector3>();

        model.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mat = obj.material as THREE.MeshStandardMaterial | undefined;
          const matName = mat?.name || "";

          if (obj.name === "CoreScreen") {
            obj.material = new THREE.MeshPhysicalMaterial({
              map: coreScreenTex.texture,
              roughness: 0.12,
              metalness: 0.04,
              clearcoat: 0.92,
              clearcoatRoughness: 0.06,
              reflectivity: 0.9,
              envMapIntensity: 0.65,
            });
          } else if (obj.name === "LeftScreen") {
            obj.material = new THREE.MeshPhysicalMaterial({
              map: leftScreenTex.texture,
              roughness: 0.12,
              metalness: 0.04,
              clearcoat: 0.92,
              clearcoatRoughness: 0.06,
              reflectivity: 0.9,
              envMapIntensity: 0.65,
            });
          } else if (obj.name === "RightScreen") {
            obj.material = new THREE.MeshPhysicalMaterial({
              map: rightScreenTex.texture,
              roughness: 0.12,
              metalness: 0.04,
              clearcoat: 0.92,
              clearcoatRoughness: 0.06,
              reflectivity: 0.9,
              envMapIntensity: 0.65,
            });
          } else if (matName === "FrostedGlass") {
            obj.material = new THREE.MeshPhysicalMaterial({
              color: new THREE.Color("#e8f2ff"),
              roughness: 0.1,
              metalness: 0.08,
              transmission: 0.52,
              thickness: 0.45,
              ior: 1.48,
              clearcoat: 1.0,
              clearcoatRoughness: 0.05,
              transparent: true,
              opacity: 0.86,
              envMapIntensity: 1.5,
            });
          } else if (matName === "DarkMirrorGlass") {
            obj.material = new THREE.MeshPhysicalMaterial({
              color: new THREE.Color("#0b1220"),
              metalness: 0.94,
              roughness: 0.05,
              clearcoat: 1.0,
              clearcoatRoughness: 0.04,
              envMapIntensity: 1.7,
            });
          } else if (matName === "PolishedChrome") {
            obj.material = new THREE.MeshPhysicalMaterial({
              color: new THREE.Color("#e2e8f0"),
              metalness: 1.0,
              roughness: 0.05,
              clearcoat: 0.8,
              envMapIntensity: 1.9,
            });
          } else if (matName === "BrushedAluminum") {
            obj.material = new THREE.MeshPhysicalMaterial({
              color: new THREE.Color("#dce5f2"),
              metalness: 0.86,
              roughness: 0.2,
              clearcoat: 0.35,
              clearcoatRoughness: 0.14,
              envMapIntensity: 1.4,
            });
          }
        });

        const hubRoot = model.getObjectByName("HubRoot") || model;
        const pedestal = model.getObjectByName("BasePedestal") || null;
        const coreGroup = model.getObjectByName("CoreDisplayGroup") || null;
        const leftWing = model.getObjectByName("LeftWingGroup") || null;
        const rightWing = model.getObjectByName("RightWingGroup") || null;
        const innerRing = model.getObjectByName("OrbitRingInner") || null;
        const outerRing = model.getObjectByName("OrbitRingOuter") || null;
        const prism = model.getObjectByName("GlassPrismCore") || null;
        const tiles: THREE.Object3D[] = [];
        for (let i = 0; i < 4; i++) {
          const t = model.getObjectByName(`ModuleTile_${i}`);
          if (t) tiles.push(t);
        }

        [pedestal, coreGroup, leftWing, rightWing, prism, ...tiles].forEach((node) => {
          if (node) basePositions.set(node, node.position.clone());
        });

        scene.add(model);
        parts = {
          root: hubRoot,
          pedestal,
          coreGroup,
          leftWing,
          rightWing,
          innerRing,
          outerRing,
          prism,
          tiles,
          basePositions,
        };
        setModelLoaded(true);
      },
      undefined,
      () => {
        // Silent graceful fallback if WebGL asset fails to load
      },
    );

    const handleResize = () => {
      if (!host) return;
      const w = host.clientWidth || window.innerWidth;
      const h = Math.max(1, host.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    // Pause WebGL loop automatically when scrolled completely past hero or tab hidden
    let inViewport = true;
    const visibilityObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              inViewport = entries.some((e) => e.isIntersecting);
            },
            { rootMargin: "160px 0px" },
          )
        : null;
    visibilityObserver?.observe(track);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let smoothProgress = progressRef.current;
    const smoothLookAt = new THREE.Vector3(0, 0.36, 0);
    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      if (!inViewport || document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!reducedMotion) elapsed += dt;

      const damp = 1 - Math.exp(-7.5 * dt);
      smoothProgress = lerp(smoothProgress, progressRef.current, damp);

      renderer.toneMappingExposure = lerp(
        renderer.toneMappingExposure,
        isDarkRef.current ? 1.24 : 1.08,
        damp,
      );

      const p = smoothProgress;
      const isCompact = (host.clientWidth || window.innerWidth) <= 860;
      const seg1 = smoothstep(0.06, 0.44, p); // Hero -> Tour 1
      const seg2 = smoothstep(0.48, 0.86, p); // Tour 1 -> Tour 2

      // Gliding specular highlight across metallic/glass bevels
      specularSweepLight.position.x = Math.sin(elapsed * 0.85) * 3.8;
      specularSweepLight.position.y = 1.9 + Math.cos(elapsed * 0.6) * 0.65;

      // Camera choreography across the 3 phases (Hero -> Scroll Tour 1 -> Scroll Tour 2)
      const cam0 = isCompact ? [0, 0.36, 8.6] : [0, 0.44, 6.75];
      const look0 = isCompact ? [0, 0.4, 0] : [0, 0.34, 0];

      // Tour 1: camera frames 3D hub cleanly on the RIGHT while Tour Card 1 appears on the LEFT
      const cam1 = isCompact ? [-0.85, 0.72, 7.6] : [-2.05, 0.76, 6.15];
      const look1 = isCompact ? [0, -0.45, 0] : [-1.25, -0.05, 0];

      // Tour 2: camera sweeps cleanly to frame 3D hub on the LEFT while Tour Card 2 appears on the RIGHT
      const cam2 = isCompact ? [0.85, 0.65, 7.4] : [2.05, 0.68, 6.0];
      const look2 = isCompact ? [0, -0.45, 0] : [1.25, -0.05, 0];

      let cx = lerp(cam0[0], cam1[0], seg1);
      let cy = lerp(cam0[1], cam1[1], seg1);
      let cz = lerp(cam0[2], cam1[2], seg1);

      cx = lerp(cx, cam2[0], seg2);
      cy = lerp(cy, cam2[1], seg2);
      cz = lerp(cz, cam2[2], seg2);

      let lx = lerp(look0[0], look1[0], seg1);
      let ly = lerp(look0[1], look1[1], seg1);
      let lz = lerp(look0[2], look1[2], seg1);

      lx = lerp(lx, look2[0], seg2);
      ly = lerp(ly, look2[1], seg2);
      lz = lerp(lz, look2[2], seg2);

      // Subtle pointer parallax
      const px = pointerRef.current.x * (isCompact ? 0.14 : 0.34);
      const py = pointerRef.current.y * (isCompact ? 0.1 : 0.22);

      targetCamPos.set(cx + px, cy - py, cz);
      targetLookAt.set(lx, ly, lz);

      camera.position.lerp(targetCamPos, damp);
      smoothLookAt.lerp(targetLookAt, damp);
      camera.lookAt(smoothLookAt);

      // Animate individual named GLB components
      if (parts) {
        const floatY = reducedMotion ? 0 : Math.sin(elapsed * 1.15) * 0.06;
        const rootBaseY = lerp(isCompact ? -0.52 : -0.34, -0.06, seg1);
        parts.root.position.y = lerp(parts.root.position.y, rootBaseY + floatY, damp);

        const targetRotY = lerp(lerp(0, -0.34, seg1), 0.32, seg2) + px * 0.22;
        const targetRotX = lerp(lerp(0.05, 0.1, seg1), 0.04, seg2) + py * 0.16;
        parts.root.rotation.y = lerp(parts.root.rotation.y, targetRotY, damp);
        parts.root.rotation.x = lerp(parts.root.rotation.x, targetRotX, damp);

        // Explode amount peaks during Scroll Tour 1, then locks into sleek panoramic fan during Scroll Tour 2
        const explode1 = seg1 * (1 - seg2);
        const fan2 = seg2;

        if (parts.coreGroup) {
          const base = parts.basePositions.get(parts.coreGroup)!;
          parts.coreGroup.position.z = lerp(parts.coreGroup.position.z, base.z + explode1 * 0.16 + fan2 * 0.3, damp);
          parts.coreGroup.position.y = lerp(parts.coreGroup.position.y, base.y + explode1 * 0.08, damp);
        }

        if (parts.leftWing) {
          const base = parts.basePositions.get(parts.leftWing)!;
          parts.leftWing.position.x = lerp(
            parts.leftWing.position.x,
            base.x - explode1 * 0.44 + fan2 * 0.12,
            damp,
          );
          parts.leftWing.position.z = lerp(
            parts.leftWing.position.z,
            base.z + explode1 * 0.26 + fan2 * 0.34,
            damp,
          );
          parts.leftWing.position.y = lerp(
            parts.leftWing.position.y,
            base.y + (reducedMotion ? 0 : Math.sin(elapsed * 1.35 + 1.1) * 0.04),
            damp,
          );
          parts.leftWing.rotation.y = lerp(parts.leftWing.rotation.y, 0.34 + explode1 * 0.14 + fan2 * 0.18, damp);
        }

        if (parts.rightWing) {
          const base = parts.basePositions.get(parts.rightWing)!;
          parts.rightWing.position.x = lerp(
            parts.rightWing.position.x,
            base.x + explode1 * 0.44 - fan2 * 0.12,
            damp,
          );
          parts.rightWing.position.z = lerp(
            parts.rightWing.position.z,
            base.z + explode1 * 0.26 + fan2 * 0.34,
            damp,
          );
          parts.rightWing.position.y = lerp(
            parts.rightWing.position.y,
            base.y + (reducedMotion ? 0 : Math.sin(elapsed * 1.35 + 2.4) * 0.04),
            damp,
          );
          parts.rightWing.rotation.y = lerp(parts.rightWing.rotation.y, -0.34 - explode1 * 0.14 - fan2 * 0.18, damp);
        }

        if (parts.innerRing) {
          parts.innerRing.rotation.z = 0.26 + elapsed * 0.28 + p * 1.65;
          parts.innerRing.rotation.x = lerp(1.26, 1.08, explode1) + fan2 * 0.22;
        }

        if (parts.outerRing) {
          parts.outerRing.rotation.z = -0.32 - elapsed * 0.19 - p * 1.35;
          parts.outerRing.rotation.y = -0.16 + explode1 * 0.38 - fan2 * 0.34;
        }

        if (parts.prism) {
          const base = parts.basePositions.get(parts.prism)!;
          parts.prism.position.y = lerp(
            parts.prism.position.y,
            base.y + explode1 * 0.32 + fan2 * 0.16 + (reducedMotion ? 0 : Math.sin(elapsed * 1.8) * 0.05),
            damp,
          );
          parts.prism.rotation.y = elapsed * 0.7 + p * 2.4;
          parts.prism.rotation.x = Math.sin(elapsed * 0.9) * 0.25;
        }

        parts.tiles.forEach((tile, idx) => {
          const base = parts!.basePositions.get(tile)!;
          const dirX = base.x >= 0 ? 1 : -1;
          const dirY = base.y >= 0 ? 1 : -1;
          const bob = reducedMotion ? 0 : Math.sin(elapsed * 1.5 + idx * 1.4) * 0.055;

          const tx = base.x + dirX * explode1 * 0.56 - dirX * fan2 * 0.1;
          const ty = base.y + dirY * explode1 * 0.28 + bob;
          const tz = base.z + explode1 * 0.36 + fan2 * 0.24;

          tile.position.x = lerp(tile.position.x, tx, damp);
          tile.position.y = lerp(tile.position.y, ty, damp);
          tile.position.z = lerp(tile.position.z, tz, damp);
          tile.rotation.y = dirX * (0.34 + explode1 * 0.45) + Math.sin(elapsed * 0.9 + idx) * 0.16;
        });
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      visibilityObserver?.disconnect();
      texDisposers.forEach((fn) => fn());
      envTarget.dispose();
      pmrem.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });

      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [featuredScreens]);

  const handlePointerMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    pointerRef.current = { x: nx, y: ny };
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  const scrollToStage = (stage: 0 | 1 | 2) => {
    const track = trackRef.current;
    if (!track) return;
    const navOffset = 68;
    const maxScroll = Math.max(1, track.offsetHeight - (window.innerHeight - navOffset));
    const targetProgress = stage === 0 ? 0 : stage === 1 ? 0.42 : 0.84;
    const trackTop = window.scrollY + track.getBoundingClientRect().top - navOffset;
    window.scrollTo({
      top: Math.max(0, trackTop + targetProgress * maxScroll),
      behavior: "smooth",
    });
  };

  const heroOpacity = 1 - heroFade;
  const heroTranslateY = -heroFade * 36;

  return (
    <section
      id="home"
      className="hero-tour-track"
      ref={trackRef}
      onMouseMove={handlePointerMove}
    >
      <div className="hero-tour-sticky">
        {/* Background architectural ambiance (respects /admin background color) */}
        <div className="hero-backdrop" aria-hidden="true">
          <div className="hero-grid" />
          <div className="hero-aurora hero-aurora-1" />
          <div className="hero-aurora hero-aurora-2" />
          <div className="hero-aurora hero-aurora-3" />
          <div className="hero-beam hero-beam-1" />
          <div className="hero-beam hero-beam-2" />
          <div className="hero-spotlight" />
        </div>

        {/* Live Interactive Three.js 3D Stage */}
        <div
          className={`hero-canvas-host ${modelLoaded ? "is-ready" : ""}`}
          ref={canvasHostRef}
          aria-hidden="true"
        />

        {/* Phase 0: Opening 1-Screen Hero Typography (No CTA buttons) */}
        <div
          className="hero-intro-layer"
          style={{
            opacity: heroOpacity,
            transform: `translate3d(0, ${heroTranslateY}px, 0)`,
            pointerEvents: heroOpacity > 0.15 ? "auto" : "none",
          }}
        >
          <div className="container hero-intro-inner">
            <div className="hero-pill">
              <span className="hero-pill-dot" />
              <span>{projects.length} Workspace Interaktif Siap Dicoba</span>
            </div>
            <h1>
              Daysheet <span className="hero-title-accent">Portofolio</span>
            </h1>
            <p className="hero-text">
              Kumpulan aplikasi web operasional buatan Daysheet untuk membantu pengelolaan tim
              lapangan, inventori gudang, studio acara, distribusi, dan alur kerja bisnis
              sehari-hari.
            </p>
          </div>
        </div>

        {/* Scroll Tour Step 1 & Step 2 Overlays */}
        <div className="container hero-tour-overlays">
          {[tour1Strength, tour2Strength].map((strength, idx) => {
            const step = TOUR_STEPS[idx];
            const isActive = strength > 0.35;
            const slideDir = step.align === "left" ? -32 : 32;
            const tx = (1 - strength) * slideDir;
            const ty = (1 - strength) * 18;
            return (
              <article
                key={step.number}
                className={`tour-card tour-card-${step.align} ${isActive ? "is-active" : ""}`}
                style={{
                  opacity: strength,
                  transform: `translate3d(${tx}px, ${ty}px, 0)`,
                  pointerEvents: isActive ? "auto" : "none",
                }}
                aria-hidden={!isActive}
              >
                <div className="tour-card-kicker">
                  <span className="tour-card-num">{step.number}</span>
                  <span className="tour-card-sep" />
                  <span className="tour-card-tag">{step.tag}</span>
                </div>
                <h2>{step.title}</h2>
                <p>{step.description}</p>
              </article>
            );
          })}
        </div>

        {/* Minimal right-edge 3-step scroll progress indicator */}
        <div className="tour-progress-rail" aria-label="Tahap tur halaman">
          {([0, 1, 2] as const).map((stage) => (
            <button
              key={stage}
              type="button"
              className={`tour-rail-dot ${activeStage === stage ? "is-active" : ""}`}
              onClick={() => scrollToStage(stage)}
              aria-label={
                stage === 0 ? "Beranda" : stage === 1 ? "Tur penjelasan 1" : "Tur penjelasan 2"
              }
            />
          ))}
        </div>
      </div>
    </section>
  );
}
