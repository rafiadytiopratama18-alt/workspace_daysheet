import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ResolvedHeroMonitor } from "../types";

interface ThreeHeroTourProps {
  projectCount: number;
  monitors: [ResolvedHeroMonitor, ResolvedHeroMonitor, ResolvedHeroMonitor];
  isDark: boolean;
}

type TourStage = 0 | 1 | 2 | 3;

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

// Exact 4 camera poses: Wide Hero -> Left Monitor -> Center Monitor -> Right Monitor
const DESKTOP_POSES: Record<TourStage, { cam: [number, number, number]; look: [number, number, number] }> = {
  0: { cam: [0, 1.52, 5.95], look: [0, 1.38, -0.25] },
  1: { cam: [-0.72, 1.04, 2.75], look: [-1.52, 0.94, -0.04] },
  2: { cam: [0, 1.06, 2.68], look: [0, 0.72, -0.44] },
  3: { cam: [0.72, 1.04, 2.75], look: [1.52, 0.94, -0.04] },
};

const COMPACT_POSES: Record<TourStage, { cam: [number, number, number]; look: [number, number, number] }> = {
  0: { cam: [0, 1.55, 8.3], look: [0, 1.28, -0.2] },
  1: { cam: [-1.52, 1.05, 3.65], look: [-2.2, 0.62, -0.04] },
  2: { cam: [0, 1.08, 3.45], look: [0, 0.56, -0.44] },
  3: { cam: [1.52, 1.05, 3.65], look: [2.2, 0.62, -0.04] },
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function createMonitorScreenTexture(
  monitor: ResolvedHeroMonitor,
  onLoaded?: () => void,
): { texture: THREE.CanvasTexture; dispose: () => void } {
  const { name: title, accent, cover: coverUrl, coverPosX, coverPosY, coverZoom } = monitor;
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 432;
  const ctx = canvas.getContext("2d");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;

  const drawWindowChrome = () => {
    if (!ctx) return;
    ctx.fillStyle = "rgba(11, 15, 25, 0.9)";
    ctx.fillRect(0, 0, canvas.width, 28);
    ["#ef4444", "#f59e0b", "#10b981"].forEach((dotColor, i) => {
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(18 + i * 14, 14, 3.8, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "rgba(226, 232, 240, 0.92)";
    ctx.font = "600 12px Inter, system-ui, sans-serif";
    ctx.fillText(title, 66, 18);

    ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
    ctx.fillRect(0, 28, canvas.width, 1);
  };

  const drawFallback = () => {
    if (!ctx) return;
    const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bg.addColorStop(0, "#0b1120");
    bg.addColorStop(1, "#172033");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fillRect(0, 29, 142, canvas.height - 29);
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(162, 50, 180, 96);
    ctx.fillRect(358, 50, 180, 96);
    ctx.fillRect(554, 50, 192, 96);
    ctx.fillRect(162, 164, 584, 242);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(186, 360);
    ctx.bezierCurveTo(286, 326, 360, 236, 466, 266);
    ctx.bezierCurveTo(562, 294, 634, 206, 722, 222);
    ctx.stroke();

    drawWindowChrome();
    texture.needsUpdate = true;
  };

  drawFallback();

  let cancelled = false;
  if (coverUrl && ctx) {
    const img = new Image();
    if (!coverUrl.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      if (cancelled) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const contentTop = 29;
      const contentH = canvas.height - contentTop;
      const imgW = Math.max(1, img.width);
      const imgH = Math.max(1, img.height);
      const posX = clamp01((coverPosX ?? 50) / 100);
      const posY = clamp01((coverPosY ?? 50) / 100);
      const zoom = Math.max(1, (coverZoom ?? 100) / 100);

      const baseScale = Math.max(canvas.width / imgW, contentH / imgH);
      const finalScale = baseScale * zoom;
      const drawW = imgW * finalScale;
      const drawH = imgH * finalScale;
      const dx = (canvas.width - drawW) * posX;
      const dy = contentTop + (contentH - drawH) * posY;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, contentTop, canvas.width, contentH);
      ctx.clip();
      ctx.drawImage(img, dx, dy, drawW, drawH);
      ctx.restore();

      drawWindowChrome();

      const bottomShade = ctx.createLinearGradient(0, canvas.height - 56, 0, canvas.height);
      bottomShade.addColorStop(0, "rgba(11, 15, 25, 0)");
      bottomShade.addColorStop(1, "rgba(11, 15, 25, 0.8)");
      ctx.fillStyle = bottomShade;
      ctx.fillRect(0, canvas.height - 56, canvas.width, 56);

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(22, canvas.height - 19, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "600 15px Inter, system-ui, sans-serif";
      ctx.fillText(title, 35, canvas.height - 14);

      texture.needsUpdate = true;
      onLoaded?.();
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

export function ThreeHeroTour({ projectCount, monitors, isDark }: ThreeHeroTourProps) {
  const trackRef = useRef<HTMLElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);

  const stageRef = useRef<TourStage>(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  const isDarkRef = useRef(isDark);
  const wakeRenderRef = useRef<(() => void) | null>(null);
  const lockUntilRef = useRef(0);
  const wasBelowHeroRef = useRef(false);

  const [activeStage, setActiveStage] = useState<TourStage>(0);
  const [modelLoaded, setModelLoaded] = useState(false);

  const monitorsKey = monitors
    .map((m) => `${m.projectId}|${m.name}|${m.accent}|${m.cover}|${m.coverPosX}|${m.coverPosY}|${m.coverZoom}`)
    .join("||");

  const goToStage = useCallback((next: TourStage) => {
    stageRef.current = next;
    setActiveStage(next);
    wakeRenderRef.current?.();
  }, []);

  const scrollToPortfolio = useCallback(() => {
    const target = document.getElementById("portofolio");
    if (target) {
      const top = Math.max(0, window.scrollY + target.getBoundingClientRect().top - 68);
      window.scrollTo({ top, behavior: "smooth" });
    } else if (trackRef.current) {
      window.scrollTo({ top: trackRef.current.offsetHeight, behavior: "smooth" });
    }
  }, []);

  useEffect(() => {
    isDarkRef.current = isDark;
    wakeRenderRef.current?.();
  }, [isDark]);

  // Discrete 1-scroll-per-step controller:
  // Scroll 1 -> Monitor 1, Scroll 2 -> Monitor 2, Scroll 3 -> Monitor 3, Scroll 4 -> Portofolio
  useEffect(() => {
    const STEP_LOCK_MS = 640;

    const handleScroll = () => {
      const y = window.scrollY;
      if (y > 24) {
        wasBelowHeroRef.current = true;
      } else if (wasBelowHeroRef.current && y <= 10) {
        // User just scrolled back up from Portofolio into Hero -> absorb residual momentum
        wasBelowHeroRef.current = false;
        lockUntilRef.current = performance.now() + 420;
        if (stageRef.current !== 3) {
          goToStage(3);
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return; // Allow browser pinch-zoom
      if (window.scrollY > 12) return; // Free scrolling inside Portofolio

      const dy = e.deltaY;
      if (Math.abs(dy) < 4) return;

      const now = performance.now();
      const current = stageRef.current;

      if (dy > 0) {
        // Scrolling DOWN inside the 3-monitor tour
        e.preventDefault();
        if (now < lockUntilRef.current) return;
        if (current < 3) {
          lockUntilRef.current = now + STEP_LOCK_MS;
          goToStage((current + 1) as TourStage);
        } else {
          lockUntilRef.current = now + 520;
          scrollToPortfolio();
        }
      } else {
        // Scrolling UP inside the 3-monitor tour
        if (current > 0) {
          e.preventDefault();
          if (now < lockUntilRef.current) return;
          lockUntilRef.current = now + STEP_LOCK_MS;
          goToStage((current - 1) as TourStage);
        }
      }
    };

    let touchStartY = 0;
    let touchTracking = false;

    const handleTouchStart = (e: TouchEvent) => {
      if (window.scrollY <= 12 && e.touches.length === 1) {
        touchStartY = e.touches[0].clientY;
        touchTracking = true;
      } else {
        touchTracking = false;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!touchTracking || e.touches.length !== 1) return;
      const dy = touchStartY - e.touches[0].clientY;
      if (Math.abs(dy) < 12) return;
      const current = stageRef.current;
      if ((dy > 0 && current < 3) || (dy < 0 && current > 0)) {
        e.preventDefault();
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!touchTracking || e.changedTouches.length === 0) return;
      touchTracking = false;
      const dy = touchStartY - e.changedTouches[0].clientY;
      if (Math.abs(dy) < 34) return;

      const now = performance.now();
      if (now < lockUntilRef.current) return;
      const current = stageRef.current;

      if (dy > 0) {
        if (current < 3) {
          lockUntilRef.current = now + STEP_LOCK_MS;
          goToStage((current + 1) as TourStage);
        } else {
          lockUntilRef.current = now + 520;
          scrollToPortfolio();
        }
      } else if (current > 0) {
        lockUntilRef.current = now + STEP_LOCK_MS;
        goToStage((current - 1) as TourStage);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (window.scrollY > 12) return;
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;

      const now = performance.now();
      const current = stageRef.current;

      if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        if (now < lockUntilRef.current) return;
        if (current < 3) {
          lockUntilRef.current = now + STEP_LOCK_MS;
          goToStage((current + 1) as TourStage);
        } else {
          lockUntilRef.current = now + 520;
          scrollToPortfolio();
        }
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        if (current > 0) {
          e.preventDefault();
          if (now < lockUntilRef.current) return;
          lockUntilRef.current = now + STEP_LOCK_MS;
          goToStage((current - 1) as TourStage);
        }
      }
    };

    // Sync navbar #home & #portofolio clicks cleanly
    const handleHashOrAnchor = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (href === "#home") {
        goToStage(0);
        wasBelowHeroRef.current = false;
      } else if (href === "#portofolio") {
        goToStage(3);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("click", handleHashOrAnchor);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("click", handleHashOrAnchor);
    };
  }, [goToStage, scrollToPortfolio]);

  // Ultra-lightweight demand-driven Three.js WebGL renderer (0% GPU when idle!)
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
        stencil: false,
      });
    } catch {
      return;
    }

    const applySize = () => {
      const w = host.clientWidth || window.innerWidth;
      const h = Math.max(1, host.clientHeight || window.innerHeight);
      const maxDpr = w >= 1024 ? 1.0 : 1.25;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(w, h, false);
      return { w, h };
    };

    const initialSize = applySize();
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDarkRef.current ? 1.15 : 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      38,
      initialSize.w / initialSize.h,
      0.1,
      40,
    );
    const startPose = (initialSize.w <= 860 ? COMPACT_POSES : DESKTOP_POSES)[stageRef.current];
    camera.position.set(...startPose.cam);

    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(3.2, 5.8, 5.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rimLight.position.set(-4.5, 2.4, -3.5);
    scene.add(rimLight);

    let rafId = 0;
    let inViewport = true;
    let disposed = false;
    let lastTime = performance.now();
    const smoothLookAt = new THREE.Vector3(...startPose.look);
    const targetCamPos = new THREE.Vector3(...startPose.cam);
    const targetLookAt = new THREE.Vector3(...startPose.look);

    const screenMaterials: {
      left: THREE.MeshBasicMaterial | null;
      center: THREE.MeshBasicMaterial | null;
      right: THREE.MeshBasicMaterial | null;
    } = { left: null, center: null, right: null };

    const dimColor = new THREE.Color("#cfd8e3");
    const brightColor = new THREE.Color("#ffffff");
    const targetLeftColor = new THREE.Color("#ffffff");
    const targetCenterColor = new THREE.Color("#ffffff");
    const targetRightColor = new THREE.Color("#ffffff");

    const renderFrame = (now: number) => {
      rafId = 0;
      if (disposed || !inViewport || document.hidden) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const damp = reducedMotion ? 1 : 1 - Math.exp(-7.2 * dt);

      const targetExposure = isDarkRef.current ? 1.15 : 1.05;
      renderer.toneMappingExposure = lerp(renderer.toneMappingExposure, targetExposure, damp);

      const isCompact = (host.clientWidth || window.innerWidth) <= 860;
      const stage = stageRef.current;
      const pose = (isCompact ? COMPACT_POSES : DESKTOP_POSES)[stage];

      const parallaxScale = reducedMotion ? 0 : isCompact ? 0.05 : 0.14;
      const px = pointerRef.current.x * parallaxScale;
      const py = pointerRef.current.y * (parallaxScale * 0.6);

      targetCamPos.set(pose.cam[0] + px, pose.cam[1] - py, pose.cam[2]);
      targetLookAt.set(pose.look[0], pose.look[1], pose.look[2]);

      camera.position.lerp(targetCamPos, damp);
      smoothLookAt.lerp(targetLookAt, damp);
      camera.lookAt(smoothLookAt);

      // Highlight the focused monitor smoothly
      targetLeftColor.copy(stage === 1 || stage === 0 ? brightColor : dimColor);
      targetCenterColor.copy(stage === 2 || stage === 0 ? brightColor : dimColor);
      targetRightColor.copy(stage === 3 || stage === 0 ? brightColor : dimColor);

      if (screenMaterials.left) screenMaterials.left.color.lerp(targetLeftColor, damp);
      if (screenMaterials.center) screenMaterials.center.color.lerp(targetCenterColor, damp);
      if (screenMaterials.right) screenMaterials.right.color.lerp(targetRightColor, damp);

      renderer.render(scene, camera);

      const stillMoving =
        camera.position.distanceToSquared(targetCamPos) > 0.00008 ||
        smoothLookAt.distanceToSquared(targetLookAt) > 0.00008 ||
        Math.abs(renderer.toneMappingExposure - targetExposure) > 0.002;

      if (stillMoving) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const wakeRender = () => {
      if (disposed || !inViewport || document.hidden) return;
      if (!rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };
    wakeRenderRef.current = wakeRender;

    const texDisposers: Array<() => void> = [];
    const leftTex = createMonitorScreenTexture(monitors[0], wakeRender);
    const centerTex = createMonitorScreenTexture(monitors[1], wakeRender);
    const rightTex = createMonitorScreenTexture(monitors[2], wakeRender);
    texDisposers.push(leftTex.dispose, centerTex.dispose, rightTex.dispose);

    const loader = new GLTFLoader();
    loader.load(
      "/models/daysheet-desk.glb?v=2",
      (gltf) => {
        if (disposed) return;

        const model = gltf.scene;
        model.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;

          if (obj.name === "LeftScreen") {
            const mat = new THREE.MeshBasicMaterial({ map: leftTex.texture, color: "#ffffff" });
            obj.material = mat;
            screenMaterials.left = mat;
          } else if (obj.name === "CenterScreen") {
            const mat = new THREE.MeshBasicMaterial({ map: centerTex.texture, color: "#ffffff" });
            obj.material = mat;
            screenMaterials.center = mat;
          } else if (obj.name === "RightScreen") {
            const mat = new THREE.MeshBasicMaterial({ map: rightTex.texture, color: "#ffffff" });
            obj.material = mat;
            screenMaterials.right = mat;
          } else if (obj.material instanceof THREE.MeshStandardMaterial) {
            const std = obj.material;
            const fastMat = new THREE.MeshLambertMaterial({
              color: std.color.clone(),
              emissive: std.emissive ? std.emissive.clone() : new THREE.Color(0x000000),
              emissiveIntensity: std.emissiveIntensity || 1,
            });
            std.dispose();
            obj.material = fastMat;
          }
        });

        scene.add(model);
        setModelLoaded(true);
        wakeRender();
      },
      undefined,
      () => {
        // Silent graceful fallback
      },
    );

    const handleResize = () => {
      if (!host) return;
      const { w, h } = applySize();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      wakeRender();
    };
    window.addEventListener("resize", handleResize);

    const visibilityObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              inViewport = entries.some((e) => e.isIntersecting);
              if (inViewport) wakeRender();
            },
            { rootMargin: "120px 0px" },
          )
        : null;
    visibilityObserver?.observe(track);

    wakeRender();

    return () => {
      disposed = true;
      wakeRenderRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      visibilityObserver?.disconnect();
      texDisposers.forEach((fn) => fn());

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
  }, [monitorsKey]);

  const handlePointerMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    if (Math.abs(nx - pointerRef.current.x) < 0.015 && Math.abs(ny - pointerRef.current.y) < 0.015) {
      return;
    }
    pointerRef.current.x = nx;
    pointerRef.current.y = ny;
    wakeRenderRef.current?.();
  };

  const handleSelectRailStage = (stage: TourStage) => {
    if (window.scrollY > 12) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    goToStage(stage);
  };

  return (
    <section
      id="home"
      className="hero-tour-track"
      ref={trackRef}
      onMouseMove={handlePointerMove}
    >
      <div className="hero-tour-sticky">
        <div className="hero-backdrop" aria-hidden="true">
          <div className="hero-grid" />
          <div className="hero-ambient-static" />
        </div>

        <div
          className={`hero-canvas-host ${modelLoaded ? "is-ready" : ""}`}
          ref={canvasHostRef}
          aria-hidden="true"
        />

        {/* Phase 0: Opening 1-Screen Hero Typography */}
        <div
          className={`hero-intro-layer ${activeStage === 0 ? "is-visible" : "is-hidden"}`}
          aria-hidden={activeStage !== 0}
        >
          <div className="container hero-intro-inner">
            <div className="hero-pill">
              <span className="hero-pill-dot" />
              <span>{projectCount} Workspace Interaktif Siap Dicoba</span>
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

        {/* 3 Discrete Scroll Tour Explanations (1 scroll = 1 monitor + explanation) */}
        <div className="container hero-tour-overlays">
          {TOUR_STEPS.map((step, idx) => {
            const isActive = activeStage === idx + 1;
            return (
              <article
                key={step.number}
                className={`tour-card tour-card-${step.align} ${isActive ? "is-active" : ""}`}
                aria-hidden={!isActive}
              >
                <div className="tour-card-kicker">
                  <span className="tour-card-num">{step.number}</span>
                  <span className="tour-card-sep">-</span>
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
              onClick={() => handleSelectRailStage(stage)}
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
