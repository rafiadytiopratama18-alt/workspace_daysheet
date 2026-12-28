import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ResolvedHeroMonitor } from "../types";

interface ThreeHeroTourProps {
  projectCount: number;
  monitors: [ResolvedHeroMonitor, ResolvedHeroMonitor, ResolvedHeroMonitor];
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

      // Compute exact CSS object-fit: cover + object-position + zoom crop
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
  const heroIntroRef = useRef<HTMLDivElement | null>(null);
  const tourCardRefs = useRef<Array<HTMLElement | null>>([null, null, null]);

  const progressRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  const isDarkRef = useRef(isDark);
  const wakeRenderRef = useRef<(() => void) | null>(null);
  const activeStageRef = useRef<0 | 1 | 2 | 3>(0);

  const [activeStage, setActiveStage] = useState<0 | 1 | 2 | 3>(0);
  const [modelLoaded, setModelLoaded] = useState(false);

  const monitorsKey = monitors
    .map((m) => `${m.projectId}|${m.name}|${m.accent}|${m.cover}|${m.coverPosX}|${m.coverPosY}|${m.coverZoom}`)
    .join("||");

  useEffect(() => {
    isDarkRef.current = isDark;
    wakeRenderRef.current?.();
  }, [isDark]);

  // Pure DOM-ref scroll driver: ZERO React re-renders per scroll frame!
  useEffect(() => {
    let raf = 0;

    const applyScrollDom = () => {
      raf = 0;
      const track = trackRef.current;
      if (!track) return;

      const navOffset = 68;
      const rect = track.getBoundingClientRect();
      const maxScroll = Math.max(1, track.offsetHeight - (window.innerHeight - navOffset));
      const p = clamp01((navOffset - rect.top) / maxScroll);
      progressRef.current = p;
      wakeRenderRef.current?.();

      // Update Hero intro directly on DOM
      const heroFade = smoothstep(0.03, 0.16, p);
      const heroEl = heroIntroRef.current;
      if (heroEl) {
        const heroOpacity = 1 - heroFade;
        heroEl.style.opacity = heroOpacity.toFixed(3);
        heroEl.style.transform = `translate3d(0, ${(-heroFade * 28).toFixed(1)}px, 0)`;
        heroEl.style.pointerEvents = heroOpacity > 0.15 ? "auto" : "none";
      }

      // Update 3 Tour cards directly on DOM
      const strengths = [
        clamp01(smoothstep(0.16, 0.25, p) * (1 - smoothstep(0.41, 0.49, p))),
        clamp01(smoothstep(0.47, 0.56, p) * (1 - smoothstep(0.7, 0.77, p))),
        clamp01(smoothstep(0.75, 0.84, p)),
      ];

      TOUR_STEPS.forEach((step, idx) => {
        const el = tourCardRefs.current[idx];
        if (!el) return;
        const s = strengths[idx];
        const isActive = s > 0.35;
        const tx =
          step.align === "right"
            ? (1 - s) * 28
            : step.align === "left"
              ? (1 - s) * -28
              : 0;
        const ty = (1 - s) * 18;
        el.style.opacity = s.toFixed(3);
        el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
        el.style.pointerEvents = isActive ? "auto" : "none";
        el.setAttribute("aria-hidden", isActive ? "false" : "true");
        el.classList.toggle("is-active", isActive);
      });

      // Only trigger React state update when integer stage actually changes (0..3)
      const nextStage: 0 | 1 | 2 | 3 = p < 0.18 ? 0 : p < 0.47 ? 1 : p < 0.75 ? 2 : 3;
      if (nextStage !== activeStageRef.current) {
        activeStageRef.current = nextStage;
        setActiveStage(nextStage);
      }
    };

    const scheduleUpdate = () => {
      if (!raf) raf = window.requestAnimationFrame(applyScrollDom);
    };

    applyScrollDom();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);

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

    // Cap DPR at 1.0 on desktop (with MSAA antialias) -> cuts pixel shader load up to 4x while staying sharp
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
    camera.position.set(0, 1.52, 5.95);

    // Ultra-fast 2-light studio rig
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
    let smoothProgress = progressRef.current;
    const smoothLookAt = new THREE.Vector3(0, 1.38, -0.25);
    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();

    const screenMaterials: {
      left: THREE.MeshBasicMaterial | null;
      center: THREE.MeshBasicMaterial | null;
      right: THREE.MeshBasicMaterial | null;
    } = { left: null, center: null, right: null };

    const dimColor = new THREE.Color("#cfd8e3");
    const brightColor = new THREE.Color("#ffffff");

    const renderFrame = (now: number) => {
      rafId = 0;
      if (disposed || !inViewport || document.hidden) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const damp = 1 - Math.exp(-8.5 * dt);
      const prevP = smoothProgress;
      smoothProgress = lerp(smoothProgress, progressRef.current, damp);

      const targetExposure = isDarkRef.current ? 1.15 : 1.05;
      renderer.toneMappingExposure = lerp(renderer.toneMappingExposure, targetExposure, damp);

      const p = smoothProgress;
      const isCompact = (host.clientWidth || window.innerWidth) <= 860;

      const seg1 = smoothstep(0.04, 0.3, p);
      const seg2 = smoothstep(0.38, 0.6, p);
      const seg3 = smoothstep(0.68, 0.9, p);

      const cam0 = isCompact ? [0, 1.55, 8.3] : [0, 1.52, 5.95];
      const look0 = isCompact ? [0, 1.28, -0.2] : [0, 1.38, -0.25];

      const cam1 = isCompact ? [-1.52, 1.05, 3.65] : [-0.72, 1.04, 2.75];
      const look1 = isCompact ? [-2.2, 0.62, -0.04] : [-1.52, 0.94, -0.04];

      const cam2 = isCompact ? [0, 1.08, 3.45] : [0, 1.06, 2.68];
      const look2 = isCompact ? [0, 0.56, -0.44] : [0, 0.72, -0.44];

      const cam3 = isCompact ? [1.52, 1.05, 3.65] : [0.72, 1.04, 2.75];
      const look3 = isCompact ? [2.2, 0.62, -0.04] : [1.52, 0.94, -0.04];

      let cx = lerp(lerp(lerp(cam0[0], cam1[0], seg1), cam2[0], seg2), cam3[0], seg3);
      let cy = lerp(lerp(lerp(cam0[1], cam1[1], seg1), cam2[1], seg2), cam3[1], seg3);
      let cz = lerp(lerp(lerp(cam0[2], cam1[2], seg1), cam2[2], seg2), cam3[2], seg3);

      let lx = lerp(lerp(lerp(look0[0], look1[0], seg1), look2[0], seg2), look3[0], seg3);
      let ly = lerp(lerp(lerp(look0[1], look1[1], seg1), look2[1], seg2), look3[1], seg3);
      let lz = lerp(lerp(lerp(look0[2], look1[2], seg1), look2[2], seg2), look3[2], seg3);

      const parallaxScale = reducedMotion ? 0 : isCompact ? 0.05 : 0.14;
      const px = pointerRef.current.x * parallaxScale;
      const py = pointerRef.current.y * (parallaxScale * 0.6);

      targetCamPos.set(cx + px, cy - py, cz);
      targetLookAt.set(lx, ly, lz);

      camera.position.lerp(targetCamPos, damp);
      smoothLookAt.lerp(targetLookAt, damp);
      camera.lookAt(smoothLookAt);

      // Zero-cost focus tint on MeshBasicMaterial screens
      const focusLeft = seg1 * (1 - seg2);
      const focusCenter = seg2 * (1 - seg3);
      const focusRight = seg3;
      const wideBoost = 1 - seg1;

      if (screenMaterials.left) {
        screenMaterials.left.color.lerpColors(dimColor, brightColor, Math.max(focusLeft, wideBoost * 0.8));
      }
      if (screenMaterials.center) {
        screenMaterials.center.color.lerpColors(dimColor, brightColor, Math.max(focusCenter, wideBoost));
      }
      if (screenMaterials.right) {
        screenMaterials.right.color.lerpColors(dimColor, brightColor, Math.max(focusRight, wideBoost * 0.8));
      }

      renderer.render(scene, camera);

      // Demand-driven stop: if camera & progress settled, pause rAF until next scroll/mouse event!
      const stillMoving =
        Math.abs(progressRef.current - smoothProgress) > 0.0004 ||
        Math.abs(smoothProgress - prevP) > 0.0002 ||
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

    // Build crisp 16:9 screen textures from Admin Top-3 monitor config
    const texDisposers: Array<() => void> = [];
    const leftTex = createMonitorScreenTexture(monitors[0], wakeRender);
    const centerTex = createMonitorScreenTexture(monitors[1], wakeRender);
    const rightTex = createMonitorScreenTexture(monitors[2], wakeRender);
    texDisposers.push(leftTex.dispose, centerTex.dispose, rightTex.dispose);

    const loader = new GLTFLoader();
    loader.load(
      "/models/daysheet-desk.glb",
      (gltf) => {
        if (disposed) return;

        const model = gltf.scene;
        model.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;

          // Self-lit MeshBasicMaterial for screens = ultra-fast shader + vivid IPS look
          if (obj.name === "LeftScreen") {
            const mat = new THREE.MeshBasicMaterial({ map: leftTex.texture, color: "#eef2f6" });
            obj.material = mat;
            screenMaterials.left = mat;
          } else if (obj.name === "CenterScreen") {
            const mat = new THREE.MeshBasicMaterial({ map: centerTex.texture, color: "#ffffff" });
            obj.material = mat;
            screenMaterials.center = mat;
          } else if (obj.name === "RightScreen") {
            const mat = new THREE.MeshBasicMaterial({ map: rightTex.texture, color: "#eef2f6" });
            obj.material = mat;
            screenMaterials.right = mat;
          } else if (obj.material instanceof THREE.MeshStandardMaterial) {
            // Replace expensive PBR Cook-Torrance shader with fast Lambert shader (4x lower GPU cost)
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

  return (
    <section
      id="home"
      className="hero-tour-track"
      ref={trackRef}
      onMouseMove={handlePointerMove}
    >
      <div className="hero-tour-sticky">
        {/* Static GPU-free studio backdrop (zero blur(80px) repaints) */}
        <div className="hero-backdrop" aria-hidden="true">
          <div className="hero-grid" />
          <div className="hero-ambient-static" />
        </div>

        {/* Live 3D Triple-Monitor Studio Desk Stage */}
        <div
          className={`hero-canvas-host ${modelLoaded ? "is-ready" : ""}`}
          ref={canvasHostRef}
          aria-hidden="true"
        />

        {/* Phase 0: Opening 1-Screen Hero Typography (Zero CTA buttons) */}
        <div className="hero-intro-layer" ref={heroIntroRef}>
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

        {/* 3 Scroll Tour Explanations (Left Monitor -> Center Monitor -> Right Monitor) */}
        <div className="container hero-tour-overlays">
          {TOUR_STEPS.map((step, idx) => (
            <article
              key={step.number}
              ref={(el) => {
                tourCardRefs.current[idx] = el;
              }}
              className={`tour-card tour-card-${step.align}`}
              style={{ opacity: 0, pointerEvents: "none" }}
              aria-hidden="true"
            >
              <div className="tour-card-kicker">
                <span className="tour-card-num">{step.number}</span>
                <span className="tour-card-sep">-</span>
                <span className="tour-card-tag">{step.tag}</span>
              </div>
              <h2>{step.title}</h2>
              <p>{step.description}</p>
            </article>
          ))}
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
