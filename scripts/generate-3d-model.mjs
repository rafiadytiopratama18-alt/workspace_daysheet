import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class NodeFileReader {
    constructor() {
      this.result = null;
      this.onloadend = null;
      this.onload = null;
      this.onerror = null;
    }
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          if (this.onload) this.onload({ target: this });
          if (this.onloadend) this.onloadend({ target: this });
        })
        .catch((err) => {
          if (this.onerror) this.onerror(err);
        });
    }
  };
}

function createRoundedRectShape(width, height, radius) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);

  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function createBeveledBox(width, height, depth, radius = 0.04, bevel = 0.012) {
  const shape = createRoundedRectShape(width, height, radius);
  const raw = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 4,
  });
  raw.center();
  raw.deleteAttribute("uv");
  const indexed = mergeVertices(raw, 1e-4);
  indexed.computeVertexNormals();
  return indexed;
}

function buildMonitorUnit(namePrefix, materials) {
  const group = new THREE.Group();
  group.name = `${namePrefix}MonitorGroup`;

  // Big 16:9 studio monitor dimensions (2.28 x 1.32)
  const w = 2.28;
  const h = 1.32;

  // Rear sleek aluminum/matte chassis
  const chassis = new THREE.Mesh(
    createBeveledBox(w, h, 0.042, 0.045, 0.012),
    materials.monitorBody,
  );
  chassis.name = `${namePrefix}Chassis`;
  group.add(chassis);

  // Subtle tapered rear VESA housing bump
  const rearBump = new THREE.Mesh(
    createBeveledBox(0.95, 0.52, 0.036, 0.04, 0.01),
    materials.matteBlackMetal,
  );
  rearBump.name = `${namePrefix}VesaHousing`;
  rearBump.position.set(0, -0.02, -0.036);
  group.add(rearBump);

  // Ultra-slim dark glass bezel frame
  const bezel = new THREE.Mesh(
    createBeveledBox(w - 0.02, h - 0.02, 0.01, 0.03, 0.004),
    materials.bezelBlack,
  );
  bezel.name = `${namePrefix}Bezel`;
  bezel.position.z = 0.027;
  group.add(bezel);

  // Big crisp screen plane (exact 0..1 UVs for live dashboard textures)
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.085, h - 0.115),
    materials.screenSurface.clone(),
  );
  screen.name = `${namePrefix}Screen`;
  screen.position.set(0, 0.014, 0.038);
  group.add(screen);

  // Tiny subtle power status LED on bottom right chin
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, 0.006), materials.statusLed);
  led.name = `${namePrefix}PowerLed`;
  led.position.set(w / 2 - 0.16, -h / 2 + 0.028, 0.038);
  group.add(led);

  return group;
}

function buildTripleMonitorDeskScene() {
  const scene = new THREE.Scene();
  scene.name = "DaysheetTripleMonitorDeskScene";

  const root = new THREE.Group();
  root.name = "WorkstationRoot";
  scene.add(root);

  // Grounded realistic PBR materials (Clean architectural studio gray desk palette)
  const materials = {
    deskSurface: new THREE.MeshStandardMaterial({
      name: "DeskStudioGray",
      color: new THREE.Color("#363f4d"),
      metalness: 0.08,
      roughness: 0.56,
    }),
    deskMat: new THREE.MeshStandardMaterial({
      name: "DeskFeltMat",
      color: new THREE.Color("#1e2430"),
      metalness: 0.02,
      roughness: 0.92,
    }),
    matteBlackMetal: new THREE.MeshStandardMaterial({
      name: "MatteSlateMetal",
      color: new THREE.Color("#1b212b"),
      metalness: 0.62,
      roughness: 0.36,
    }),
    anodizedSilver: new THREE.MeshStandardMaterial({
      name: "AnodizedSilver",
      color: new THREE.Color("#cbd5e1"),
      metalness: 0.85,
      roughness: 0.24,
    }),
    monitorBody: new THREE.MeshStandardMaterial({
      name: "MonitorChassis",
      color: new THREE.Color("#1f2633"),
      metalness: 0.52,
      roughness: 0.34,
    }),
    bezelBlack: new THREE.MeshStandardMaterial({
      name: "MonitorBezel",
      color: new THREE.Color("#0d1118"),
      metalness: 0.26,
      roughness: 0.2,
    }),
    screenSurface: new THREE.MeshStandardMaterial({
      name: "ScreenSurface",
      color: new THREE.Color("#ffffff"),
      metalness: 0.05,
      roughness: 0.16,
    }),
    keycapDark: new THREE.MeshStandardMaterial({
      name: "KeycapMatte",
      color: new THREE.Color("#2b3342"),
      metalness: 0.12,
      roughness: 0.62,
    }),
    keycapAccent: new THREE.MeshStandardMaterial({
      name: "KeycapAccent",
      color: new THREE.Color("#2563eb"),
      metalness: 0.15,
      roughness: 0.5,
    }),
    lightbarGlow: new THREE.MeshStandardMaterial({
      name: "LightbarStrip",
      color: new THREE.Color("#f8fafc"),
      emissive: new THREE.Color("#e0f2fe"),
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
    statusLed: new THREE.MeshStandardMaterial({
      name: "StatusLed",
      color: new THREE.Color("#38bdf8"),
      emissive: new THREE.Color("#38bdf8"),
      emissiveIntensity: 1.2,
    }),
    ceramicMug: new THREE.MeshStandardMaterial({
      name: "CeramicMug",
      color: new THREE.Color("#e2e8f0"),
      metalness: 0.04,
      roughness: 0.32,
    }),
    paperWhite: new THREE.MeshStandardMaterial({
      name: "NotebookPaper",
      color: new THREE.Color("#f8fafc"),
      metalness: 0.02,
      roughness: 0.88,
    }),
  };

  // =========================================================
  // 1. Minimalist Studio Desk + Legs + Desk Mat (Top at y = 0)
  // =========================================================
  const deskGroup = new THREE.Group();
  deskGroup.name = "DeskGroup";

  const tabletop = new THREE.Mesh(
    createBeveledBox(7.4, 0.1, 2.75, 0.05, 0.014),
    materials.deskSurface,
  );
  tabletop.name = "DeskTabletop";
  tabletop.position.set(0, -0.064, 0.08);
  deskGroup.add(tabletop);

  // Under-desk steel frame + side legs
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.07, 0.09), materials.matteBlackMetal);
  crossbar.name = "DeskCrossbar";
  crossbar.position.set(0, -0.17, -0.45);
  deskGroup.add(crossbar);

  [-3.15, 3.15].forEach((lx, i) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.1, 0.11), materials.matteBlackMetal);
    leg.name = `DeskLeg_${i}`;
    leg.position.set(lx, -1.16, -0.1);
    deskGroup.add(leg);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 2.05), materials.matteBlackMetal);
    upperArm.name = `DeskLegBracket_${i}`;
    upperArm.position.set(lx, -0.15, 0.08);
    deskGroup.add(upperArm);
  });

  // Large matte desk mat
  const deskMat = new THREE.Mesh(
    createBeveledBox(3.15, 0.012, 1.12, 0.04, 0.003),
    materials.deskMat,
  );
  deskMat.name = "DeskMat";
  deskMat.position.set(0, 0.004, 0.44);
  deskGroup.add(deskMat);

  root.add(deskGroup);

  // =========================================================
  // 2. Triple-Monitor Articulated Desk Clamp & VESA Arms
  // =========================================================
  const rigGroup = new THREE.Group();
  rigGroup.name = "MonitorRigGroup";

  // Heavy desk clamp base + vertical steel column
  const clampBase = new THREE.Mesh(
    createBeveledBox(0.32, 0.06, 0.28, 0.03, 0.008),
    materials.matteBlackMetal,
  );
  clampBase.name = "RigClampBase";
  clampBase.position.set(0, 0.025, -0.82);
  rigGroup.add(clampBase);

  const centerPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.048, 1.12, 12),
    materials.matteBlackMetal,
  );
  centerPole.name = "RigCenterPole";
  centerPole.position.set(0, 0.56, -0.82);
  rigGroup.add(centerPole);

  // Center VESA arm neck reaching forward to CenterMonitor
  const centerArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.34), materials.matteBlackMetal);
  centerArm.name = "RigCenterArm";
  centerArm.position.set(0, 0.92, -0.64);
  rigGroup.add(centerArm);

  // Left & Right articulated monitor arms
  [-1, 1].forEach((dir) => {
    const side = dir < 0 ? "Left" : "Right";
    const armCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.14, 12),
      materials.anodizedSilver,
    );
    armCollar.name = `RigCollar_${side}`;
    armCollar.position.set(0, 0.86, -0.82);
    rigGroup.add(armCollar);

    // Outer reaching arm segment (cleanly behind monitors)
    const armBar = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.065, 0.065), materials.matteBlackMetal);
    armBar.name = `RigArmBar_${side}`;
    armBar.position.set(dir * 0.94, 0.88, -0.7);
    armBar.rotation.y = -dir * 0.14;
    rigGroup.add(armBar);

    // Elbow joint
    const elbow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.11, 10),
      materials.anodizedSilver,
    );
    elbow.name = `RigElbow_${side}`;
    elbow.position.set(dir * 1.88, 0.88, -0.56);
    rigGroup.add(elbow);

    // Forearm reaching cleanly into rear VESA plate without piercing screen
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.062, 0.062), materials.matteBlackMetal);
    forearm.name = `RigForearm_${side}`;
    forearm.position.set(dir * 2.02, 0.9, -0.4);
    forearm.rotation.y = dir * 0.72;
    rigGroup.add(forearm);
  });

  root.add(rigGroup);

  // =========================================================
  // 3. THREE BIG STUDIO MONITORS (Left, Center, Right Cockpit)
  // =========================================================
  const centerMonitor = buildMonitorUnit("Center", materials);
  centerMonitor.position.set(0, 0.96, -0.44);
  centerMonitor.rotation.set(-0.025, 0, 0);

  // Sleek Studio Monitor Lightbar mounted on top of Center Monitor
  const lightBarGroup = new THREE.Group();
  lightBarGroup.name = "MonitorLightBar";
  lightBarGroup.position.set(0, 0.695, 0.04);

  const lightBarTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 1.38, 10),
    materials.matteBlackMetal,
  );
  lightBarTube.rotation.z = Math.PI / 2;
  lightBarTube.name = "LightBarTube";
  lightBarGroup.add(lightBarTube);

  const lightBarEmitter = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.01, 0.018), materials.lightbarGlow);
  lightBarEmitter.position.set(0, -0.022, 0.008);
  lightBarEmitter.name = "LightBarEmitter";
  lightBarGroup.add(lightBarEmitter);

  const lightBarClip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.09), materials.matteBlackMetal);
  lightBarClip.position.set(0, -0.02, -0.045);
  lightBarClip.name = "LightBarClip";
  lightBarGroup.add(lightBarClip);

  centerMonitor.add(lightBarGroup);
  root.add(centerMonitor);

  // Left BIG Monitor (angled inward cleanly, tight seam with Center)
  const leftMonitor = buildMonitorUnit("Left", materials);
  leftMonitor.position.set(-2.24, 0.96, -0.04);
  leftMonitor.rotation.set(-0.025, 0.35, 0);
  root.add(leftMonitor);

  // Right BIG Monitor (mirror-angled inward cleanly)
  const rightMonitor = buildMonitorUnit("Right", materials);
  rightMonitor.position.set(2.24, 0.96, -0.04);
  rightMonitor.rotation.set(-0.025, -0.35, 0);
  root.add(rightMonitor);

  // =========================================================
  // 4. Clean Real Desk Peripherals (Keyboard, Mouse, Speakers, Mug, Pad)
  // =========================================================
  const keyboardGroup = new THREE.Group();
  keyboardGroup.name = "KeyboardGroup";
  keyboardGroup.position.set(-0.18, 0.028, 0.44);
  keyboardGroup.rotation.x = 0.075;

  const kbBody = new THREE.Mesh(
    createBeveledBox(1.18, 0.032, 0.42, 0.025, 0.006),
    materials.matteBlackMetal,
  );
  kbBody.name = "KeyboardChassis";
  keyboardGroup.add(kbBody);

  // Clean sculpted keycap rows (low-poly precision rows)
  for (let row = 0; row < 4; row++) {
    const zPos = -0.13 + row * 0.082;
    const rowWidth = row === 3 ? 1.06 : 1.08;
    const keyRow = new THREE.Mesh(new THREE.BoxGeometry(rowWidth, 0.018, 0.062), materials.keycapDark);
    keyRow.name = `KeyRow_${row}`;
    keyRow.position.set(0, 0.022, zPos);
    keyboardGroup.add(keyRow);
  }
  // Subtle blue Esc accent keycap
  const escKey = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.02, 0.062), materials.keycapAccent);
  escKey.name = "KeyEscAccent";
  escKey.position.set(-0.505, 0.024, -0.13);
  keyboardGroup.add(escKey);
  root.add(keyboardGroup);

  // Ergonomic Wireless Mouse
  const mouseGroup = new THREE.Group();
  mouseGroup.name = "MouseGroup";
  mouseGroup.position.set(0.84, 0.032, 0.48);

  const mouseBody = new THREE.Mesh(
    createBeveledBox(0.22, 0.042, 0.36, 0.09, 0.016),
    materials.matteBlackMetal,
  );
  mouseBody.name = "MouseBody";
  mouseGroup.add(mouseBody);

  const scrollWheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.024, 12),
    materials.anodizedSilver,
  );
  scrollWheel.rotation.z = Math.PI / 2;
  scrollWheel.position.set(0, 0.026, -0.08);
  scrollWheel.name = "MouseWheel";
  mouseGroup.add(scrollWheel);
  root.add(mouseGroup);

  // Compact Studio Speakers tucked subtly under outer corners
  [-2.82, 2.82].forEach((sx, idx) => {
    const spk = new THREE.Group();
    spk.name = `StudioSpeaker_${idx}`;
    spk.position.set(sx, 0.16, -0.25);
    spk.rotation.y = sx < 0 ? 0.34 : -0.34;

    const cab = new THREE.Mesh(
      createBeveledBox(0.32, 0.34, 0.3, 0.03, 0.008),
      materials.matteBlackMetal,
    );
    spk.add(cab);

    const woofer = new THREE.Mesh(
      new THREE.TorusGeometry(0.082, 0.012, 10, 24),
      materials.anodizedSilver,
    );
    woofer.position.set(0, -0.04, 0.16);
    spk.add(woofer);
    root.add(spk);
  });

  // Minimalist Ceramic Coffee Mug on left desk side
  const mugGroup = new THREE.Group();
  mugGroup.name = "CoffeeMug";
  mugGroup.position.set(-1.92, 0.13, 0.56);

  const mugBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.102, 0.25, 14),
    materials.ceramicMug,
  );
  mugGroup.add(mugBody);

  const mugHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.016, 6, 12, Math.PI),
    materials.ceramicMug,
  );
  mugHandle.rotation.z = -Math.PI / 2;
  mugHandle.position.set(0.105, 0, 0);
  mugGroup.add(mugHandle);
  root.add(mugGroup);

  // Clean Open Sketchpad / Notebook on right desk side
  const notebookGroup = new THREE.Group();
  notebookGroup.name = "DeskNotebook";
  notebookGroup.position.set(1.88, 0.018, 0.55);
  notebookGroup.rotation.y = -0.24;

  const nbCover = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.014, 0.56), materials.matteBlackMetal);
  notebookGroup.add(nbCover);

  const nbPages = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.018, 0.52), materials.paperWhite);
  nbPages.position.y = 0.012;
  notebookGroup.add(nbPages);

  const pen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.38, 10),
    materials.anodizedSilver,
  );
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.35;
  pen.position.set(0.06, 0.03, 0.08);
  notebookGroup.add(pen);
  root.add(notebookGroup);

  // Optimize for ultra-low draw calls: merge all static non-screen meshes sharing the same material
  // while keeping LeftScreen, CenterScreen, and RightScreen intact for live textures!
  scene.updateMatrixWorld(true);
  const keepNames = new Set(["LeftScreen", "CenterScreen", "RightScreen"]);
  const buckets = new Map();
  const keptScreens = [];

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (keepNames.has(obj.name)) {
      const worldGeom = obj.geometry.clone();
      worldGeom.applyMatrix4(obj.matrixWorld);
      const screenMesh = new THREE.Mesh(worldGeom, obj.material);
      screenMesh.name = obj.name;
      keptScreens.push(screenMesh);
      return;
    }

    const mat = obj.material;
    const matKey = mat.name || mat.uuid;
    if (!buckets.has(matKey)) {
      buckets.set(matKey, { material: mat, geometries: [] });
    }
    let g = obj.geometry.clone();
    g.applyMatrix4(obj.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    buckets.get(matKey).geometries.push(g);
  });

  const optimizedScene = new THREE.Scene();
  optimizedScene.name = "DaysheetTripleMonitorDeskScene";
  const optRoot = new THREE.Group();
  optRoot.name = "WorkstationRoot";
  optimizedScene.add(optRoot);

  for (const [matKey, entry] of buckets.entries()) {
    const mergedRaw = mergeGeometries(entry.geometries, false);
    if (!mergedRaw) continue;
    const merged = mergeVertices(mergedRaw, 1e-4);
    merged.computeVertexNormals();
    const mesh = new THREE.Mesh(merged, entry.material);
    mesh.name = `Merged_${matKey}`;
    optRoot.add(mesh);
  }

  for (const scr of keptScreens) {
    optRoot.add(scr);
  }

  return optimizedScene;
}

async function main() {
  const scene = buildTripleMonitorDeskScene();
  const exporter = new GLTFExporter();
  const outDir = path.resolve("public", "models");
  const outFile = path.join(outDir, "daysheet-desk.glb");
  fs.mkdirSync(outDir, { recursive: true });

  // Clean up previous model if present
  const oldFile = path.join(outDir, "daysheet-hub.glb");
  if (fs.existsSync(oldFile)) {
    fs.unlinkSync(oldFile);
  }

  const glbBuffer = await new Promise((resolve, reject) => {
    exporter.parse(
      scene,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(Buffer.from(result));
        } else {
          reject(new Error("Expected binary ArrayBuffer from GLTFExporter"));
        }
      },
      (err) => reject(err),
      { binary: true },
    );
  });

  fs.writeFileSync(outFile, glbBuffer);
  const sizeKb = (glbBuffer.length / 1024).toFixed(1);
  console.log(`Generated Blender-compatible Triple-Monitor Desk GLB: ${outFile} (${sizeKb} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
