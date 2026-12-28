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
  align: "right" | "bottom" | "left";
}

const TOUR_STEPS: TourStepCopy[] = [
  {
    number: "01",
    tag: "Layar Operasional",
    title: "Pantau Aktivitas Tim & Lapangan Real-Time",
    description:
      "Kelola kehadiran, penugasan lapangan, jadwal harian, dan pelaporan operasional dalam tampilan layar kerja yang rapi dan mudah dipantau.",
    align: "right",
  },
  {
    number: "02",
    tag: "Layar Inventori & Distribusi",
    title: "Kontrol Stok, Gudang, dan Alur Pesanan",
    description:
      "Lacak ketersediaan barang, mutasi stok, distribusi produk, hingga pencatatan transaksi harian secara terstruktur dalam satu workspace.",
    align: "bottom",
  },
  {
    number: "03",
    tag: "Layar Interaktif Penuh",
    title: "Buka dan Coba Semua Aplikasi di Browser",
    description:
      "Setiap project di bawah siap dijalankan secara penuh langsung dari browser Anda dengan data demo realistis tanpa instalasi tambahan.",
    align: "left",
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

function createMonitorScreenTexture(
  title: string,
  accent: string,
  coverUrl?: string,
): { texture: THREE.CanvasTexture; dispose: () => void } {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 576;
  const ctx = canvas.getContext("2d");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const drawWindowChrome = () => {
    if (!ctx) return;
    // Sleek dark top desktop bar
    ctx.fillStyle = "rgba(11, 15, 25, 0.88)";
    ctx.fillRect(0, 0, canvas.width, 34);
    ["#ef4444", "#f59e0b", "#10b981"].forEach((dotColor, i) => {
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(22 + i * 18, 17, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "rgba(226, 232, 240, 0.9)";
    ctx.font = "600 14px Inter, system-ui, sans-serif";
    ctx.fillText(title, 84, 22);

    // Subtle divider line
    ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
    ctx.fillRect(0, 34, canvas.width, 1);
  };

  const drawFallback = () => {
    if (!ctx) return;
    const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bg.addColorStop(0, "#0b1120");
    bg.addColorStop(1, "#172033");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Sidebar + dashboard panels
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    ctx.fillRect(0, 35, 190, canvas.height - 35);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fillRect(216, 62, 240, 126);
    ctx.fillRect(476, 62, 240, 126);
    ctx.fillRect(736, 62, 260, 126);
    ctx.fillRect(216, 212, 780, 326);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(248, 480);
    ctx.bezierCurveTo(380, 440, 480, 310, 620, 355);
    ctx.bezierCurveTo(750, 395, 840, 270, 964, 290);
    ctx.stroke();

    drawWindowChrome();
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

      const contentTop = 35;
      const contentH = canvas.height - contentTop;
      const imgRatio = img.width / Math.max(1, img.height);
      const targetRatio = canvas.width / contentH;
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;

      if (imgRatio > targetRatio) {
        sw = img.height * targetRatio;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / targetRatio;
        sy = (img.height - sh) / 2;
      }

      ctx.drawImage(img, sx, sy, sw, sh, 0, contentTop, canvas.width, contentH);
      drawWindowChrome();

      // Clean subtle bottom status strip
      const bottomShade = ctx.createLinearGradient(0, canvas.height - 70, 0, canvas.height);
      bottomShade.addColorStop(0, "rgba(11, 15, 25, 0)");
      bottomShade.addColorStop(1, "rgba(11, 15, 25, 0.78)");
      ctx.fillStyle = bottomShade;
      ctx.fillRect(0, canvas.height - 70, canvas.width, 70);

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(28, canvas.height - 24, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "600 18px Inter, system-ui, sans-serif";
      ctx.fillText(title, 44, canvas.height - 18);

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

  const [activeStage, setActiveStage] = useState<0 | 1 | 2 | 3>(0);
  const [heroFade, setHeroFade] = useState(0);
  const [stepStrengths, setStepStrengths] = useState<[number, number, number]>([0, 0, 0]);
  const [modelLoaded, setModelLoaded] = useState(false);

  const featuredScreens = useMemo(() => {
    const center = projects[0];
    const left = projects[1] || center;
    const right = projects[2] || left || center;
    return { left, center, right };
  }, [projects]);

  // Track scroll progress across the 4-phase sticky stage (Hero + 3 Monitor Tours)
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

      const nextHeroFade = smoothstep(0.03, 0.16, p);

      // Step 1 (Left Monitor): ~0.18 -> 0.46
      const s1 = clamp01(smoothstep(0.16, 0.25, p) * (1 - smoothstep(0.41, 0.49, p)));
      // Step 2 (Center Monitor): ~0.48 -> 0.74
      const s2 = clamp01(smoothstep(0.47, 0.56, p) * (1 - smoothstep(0.7, 0.77, p)));
      // Step 3 (Right Monitor): ~0.76 -> 1.00
      const s3 = clamp01(smoothstep(0.75, 0.84, p));

      setHeroFade(nextHeroFade);
      setStepStrengths([s1, s2, s3]);
      setActiveStage(p < 0.18 ? 0 : p < 0.47 ? 1 : p < 0.75 ? 2 : 3);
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

  // Initialize Three.js WebGL stage & load Blender-compatible Triple-Monitor Desk GLB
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
    renderer.toneMappingExposure = isDarkRef.current ? 1.18 : 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      38,
      (host.clientWidth || window.innerWidth) / Math.max(1, host.clientHeight || window.innerHeight),
      0.1,
      60,
    );
    camera.position.set(0, 1.52, 5.95);

    // Realistic studio softbox reflections (PMREM RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Grounded architectural studio lighting (warm desk lamp + cool screen fill)
    const ambient = new THREE.AmbientLight(0xffffff, 0.52);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 1.45);
    keyLight.position.set(3.5, 6.2, 5.4);
    scene.add(keyLight);

    // Practical overhead monitor lightbar illuminating keyboard & desk mat
    const deskLightBar = new THREE.PointLight(0xfff5e4, 2.2, 5.5, 1.6);
    deskLightBar.position.set(0, 1.58, -0.15);
    scene.add(deskLightBar);

    // Subtle practical bias lights behind desk (cool cyan left + warm amber right)
    const leftBiasLight = new THREE.PointLight(0x38bdf8, 1.9, 7.5, 1.5);
    leftBiasLight.position.set(-2.6, 0.85, -1.55);
    scene.add(leftBiasLight);

    const rightBiasLight = new THREE.PointLight(0xf59e0b, 1.35, 7.5, 1.5);
    rightBiasLight.position.set(2.6, 0.95, -1.55);
    scene.add(rightBiasLight);

    // Build crisp 16:9 screen textures from real portfolio projects
    const texDisposers: Array<() => void> = [];
    const leftTex = createMonitorScreenTexture(
      featuredScreens.left?.name || "StokRuang",
      featuredScreens.left?.accent || "#0d9488",
      featuredScreens.left?.cover,
    );
    const centerTex = createMonitorScreenTexture(
      featuredScreens.center?.name || "FieldForce Hub",
      featuredScreens.center?.accent || "#2563eb",
      featuredScreens.center?.cover,
    );
    const rightTex = createMonitorScreenTexture(
      featuredScreens.right?.name || "1.7 One Decoration",
      featuredScreens.right?.accent || "#4f46e5",
      featuredScreens.right?.cover,
    );
    texDisposers.push(leftTex.dispose, centerTex.dispose, rightTex.dispose);

    const screenMaterials: {
      left: THREE.MeshPhysicalMaterial | null;
      center: THREE.MeshPhysicalMaterial | null;
      right: THREE.MeshPhysicalMaterial | null;
    } = { left: null, center: null, right: null };

    let workstationRoot: THREE.Object3D | null = null;
    let disposed = false;

    const loader = new GLTFLoader();
    loader.load(
      "/models/daysheet-desk.glb",
      (gltf) => {
        if (disposed) return;

        const model = gltf.scene;
        model.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;

          if (obj.name === "LeftScreen") {
            const mat = new THREE.MeshPhysicalMaterial({
              map: leftTex.texture,
              emissiveMap: leftTex.texture,
              emissive: new THREE.Color("#ffffff"),
              emissiveIntensity: 0.42,
              roughness: 0.16,
              metalness: 0.04,
              clearcoat: 0.72,
              clearcoatRoughness: 0.1,
              envMapIntensity: 0.5,
            });
            obj.material = mat;
            screenMaterials.left = mat;
          } else if (obj.name === "CenterScreen") {
            const mat = new THREE.MeshPhysicalMaterial({
              map: centerTex.texture,
              emissiveMap: centerTex.texture,
              emissive: new THREE.Color("#ffffff"),
              emissiveIntensity: 0.48,
              roughness: 0.16,
              metalness: 0.04,
              clearcoat: 0.72,
              clearcoatRoughness: 0.1,
              envMapIntensity: 0.5,
            });
            obj.material = mat;
            screenMaterials.center = mat;
          } else if (obj.name === "RightScreen") {
            const mat = new THREE.MeshPhysicalMaterial({
              map: rightTex.texture,
              emissiveMap: rightTex.texture,
              emissive: new THREE.Color("#ffffff"),
              emissiveIntensity: 0.42,
              roughness: 0.16,
              metalness: 0.04,
              clearcoat: 0.72,
              clearcoatRoughness: 0.1,
              envMapIntensity: 0.5,
            });
            obj.material = mat;
            screenMaterials.right = mat;
          } else if (obj.material instanceof THREE.MeshStandardMaterial) {
            obj.material.envMapIntensity = obj.material.name === "DeskFeltMat" ? 0.35 : 0.95;
          }
        });

        workstationRoot = model.getObjectByName("WorkstationRoot") || model;
        scene.add(model);
        setModelLoaded(true);
      },
      undefined,
      () => {
        // Silent graceful fallback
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

    // Pause WebGL render loop automatically when hero is scrolled out of view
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
    let smoothProgress = progressRef.current;
    const smoothLookAt = new THREE.Vector3(0, 1.38, -0.25);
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

      const damp = 1 - Math.exp(-6.8 * dt);
      smoothProgress = lerp(smoothProgress, progressRef.current, damp);

      renderer.toneMappingExposure = lerp(
        renderer.toneMappingExposure,
        isDarkRef.current ? 1.18 : 1.06,
        damp,
      );

      const p = smoothProgress;
      const isCompact = (host.clientWidth || window.innerWidth) <= 860;

      // 3 smooth transitions across the 4 poses:
      // Pose 0 (Wide 3-Monitor Hero) -> Pose 1 (Left Monitor) -> Pose 2 (Center Monitor) -> Pose 3 (Right Monitor)
      const seg1 = smoothstep(0.04, 0.3, p);
      const seg2 = smoothstep(0.38, 0.6, p);
      const seg3 = smoothstep(0.68, 0.9, p);

      // Pose 0: Wide architectural shot of all 3 big monitors + desk
      const cam0 = isCompact ? [0, 1.55, 8.3] : [0, 1.52, 5.95];
      const look0 = isCompact ? [0, 1.28, -0.2] : [0, 1.38, -0.25];

      // Pose 1: Close-up facing the BIG Left Monitor (monitor on left, Tour Card 01 on right)
      const cam1 = isCompact ? [-1.52, 1.05, 3.65] : [-0.72, 1.04, 2.75];
      const look1 = isCompact ? [-2.2, 0.62, -0.04] : [-1.52, 0.94, -0.04];

      // Pose 2: Dramatic centered close-up of the BIG Center Monitor + lightbar (Tour Card 02 bottom-center)
      const cam2 = isCompact ? [0, 1.08, 3.45] : [0, 1.06, 2.68];
      const look2 = isCompact ? [0, 0.56, -0.44] : [0, 0.72, -0.44];

      // Pose 3: Close-up facing the BIG Right Monitor (monitor on right, Tour Card 03 on left)
      const cam3 = isCompact ? [1.52, 1.05, 3.65] : [0.72, 1.04, 2.75];
      const look3 = isCompact ? [2.2, 0.62, -0.04] : [1.52, 0.94, -0.04];

      let cx = lerp(cam0[0], cam1[0], seg1);
      let cy = lerp(cam0[1], cam1[1], seg1);
      let cz = lerp(cam0[2], cam1[2], seg1);

      cx = lerp(cx, cam2[0], seg2);
      cy = lerp(cy, cam2[1], seg2);
      cz = lerp(cz, cam2[2], seg2);

      cx = lerp(cx, cam3[0], seg3);
      cy = lerp(cy, cam3[1], seg3);
      cz = lerp(cz, cam3[2], seg3);

      let lx = lerp(look0[0], look1[0], seg1);
      let ly = lerp(look0[1], look1[1], seg1);
      let lz = lerp(look0[2], look1[2], seg1);

      lx = lerp(lx, look2[0], seg2);
      ly = lerp(ly, look2[1], seg2);
      lz = lerp(lz, look2[2], seg2);

      lx = lerp(lx, look3[0], seg3);
      ly = lerp(ly, look3[1], seg3);
      lz = lerp(lz, look3[2], seg3);

      // Subtle grounded pointer parallax (like gently leaning your head left/right)
      const parallaxScale = reducedMotion ? 0 : isCompact ? 0.06 : 0.16;
      const px = pointerRef.current.x * parallaxScale;
      const py = pointerRef.current.y * (parallaxScale * 0.65);

      targetCamPos.set(cx + px, cy - py, cz);
      targetLookAt.set(lx, ly, lz);

      camera.position.lerp(targetCamPos, damp);
      smoothLookAt.lerp(targetLookAt, damp);
      camera.lookAt(smoothLookAt);

      // Gently boost screen glow on whichever monitor is currently in focus
      const focusLeft = seg1 * (1 - seg2);
      const focusCenter = seg2 * (1 - seg3);
      const focusRight = seg3;

      if (screenMaterials.left) {
        screenMaterials.left.emissiveIntensity = lerp(0.36, 0.64, focusLeft);
      }
      if (screenMaterials.center) {
        screenMaterials.center.emissiveIntensity = lerp(0.4, 0.66, focusCenter);
      }
      if (screenMaterials.right) {
        screenMaterials.right.emissiveIntensity = lerp(0.36, 0.64, focusRight);
      }

      // Subtle settle-in breath on desk root (zero floating/spinning gimmicks!)
      if (workstationRoot) {
        workstationRoot.position.y = lerp(workstationRoot.position.y, 0, damp);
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

  const scrollToStage = (stage: 0 | 1 | 2 | 3) => {
    const track = trackRef.current;
    if (!track) return;
    const navOffset = 68;
    const maxScroll = Math.max(1, track.offsetHeight - (window.innerHeight - navOffset));
    const targetMap: Record<0 | 1 | 2 | 3, number> = {
      0: 0,
      1: 0.33,
      2: 0.62,
      3: 0.91,
    };
    const trackTop = window.scrollY + track.getBoundingClientRect().top - navOffset;
    window.scrollTo({
      top: Math.max(0, trackTop + targetMap[stage] * maxScroll),
      behavior: "smooth",
    });
  };

  const heroOpacity = 1 - heroFade;
  const heroTranslateY = -heroFade * 32;

  return (
    <section
      id="home"
      className="hero-tour-track"
      ref={trackRef}
      onMouseMove={handlePointerMove}
    >
      <div className="hero-tour-sticky">
        {/* Clean studio ambiance (respects /admin background color, zero stars) */}
        <div className="hero-backdrop" aria-hidden="true">
          <div className="hero-grid" />
          <div className="hero-aurora hero-aurora-1" />
          <div className="hero-aurora hero-aurora-2" />
          <div className="hero-spotlight" />
        </div>

        {/* Live 3D Triple-Monitor Studio Desk Stage */}
        <div
          className={`hero-canvas-host ${modelLoaded ? "is-ready" : ""}`}
          ref={canvasHostRef}
          aria-hidden="true"
        />

        {/* Phase 0: Opening 1-Screen Hero Typography (Zero CTA buttons) */}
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

        {/* 3 Scroll Tour Explanations (Left Monitor -> Center Monitor -> Right Monitor) */}
        <div className="container hero-tour-overlays">
          {TOUR_STEPS.map((step, idx) => {
            const strength = stepStrengths[idx];
            const isActive = strength > 0.35;
            const tx =
              step.align === "right"
                ? (1 - strength) * 32
                : step.align === "left"
                  ? (1 - strength) * -32
                  : 0;
            const ty = (1 - strength) * 22;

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

        {/* Minimal Right-Edge 4-Point Monitor Tour Indicator */}
        <div className="tour-progress-rail" aria-label="Tahap tur layar">
          {([0, 1, 2, 3] as const).map((stage) => (
            <button
              key={stage}
              type="button"
              className={`tour-rail-dot ${activeStage === stage ? "is-active" : ""}`}
              onClick={() => scrollToStage(stage)}
              aria-label={
                stage === 0 ? "Tampilan penuh 3 layar" : `Tur layar ${stage}`
              }
            />
          ))}
        </div>
      </div>
    </section>
  );
}
