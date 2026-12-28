import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Polyfill FileReader for Node.js so GLTFExporter binary mode works seamlessly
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
    readAsDataURL(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          const base64 = Buffer.from(buf).toString("base64");
          this.result = `data:${blob.type || "application/octet-stream"};base64,${base64}`;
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

function createBeveledPanelGeometry(width, height, depth, radius, bevelSize = 0.018) {
  const shape = createRoundedRectShape(width, height, radius);
  const raw = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize,
    bevelThickness: bevelSize,
    curveSegments: 6,
  });
  raw.center();
  raw.deleteAttribute("uv");
  const indexed = mergeVertices(raw, 1e-4);
  indexed.computeVertexNormals();
  return indexed;
}

function buildDaysheetHubScene() {
  const scene = new THREE.Scene();
  scene.name = "DaysheetHubScene";

  const root = new THREE.Group();
  root.name = "HubRoot";
  scene.add(root);

  // Shared PBR Materials (Blender Principled BSDF compatible via glTF 2.0)
  const brushedAluminum = new THREE.MeshStandardMaterial({
    name: "BrushedAluminum",
    color: new THREE.Color("#dbe4f0"),
    metalness: 0.86,
    roughness: 0.22,
  });

  const anodizedSlate = new THREE.MeshStandardMaterial({
    name: "AnodizedSlate",
    color: new THREE.Color("#1e293b"),
    metalness: 0.72,
    roughness: 0.28,
  });

  const darkMirrorGlass = new THREE.MeshStandardMaterial({
    name: "DarkMirrorGlass",
    color: new THREE.Color("#0b1220"),
    metalness: 0.92,
    roughness: 0.08,
  });

  const frostedGlass = new THREE.MeshStandardMaterial({
    name: "FrostedGlass",
    color: new THREE.Color("#eef6ff"),
    metalness: 0.18,
    roughness: 0.14,
    transparent: true,
    opacity: 0.78,
  });

  const chromeRingMat = new THREE.MeshStandardMaterial({
    name: "PolishedChrome",
    color: new THREE.Color("#e2e8f0"),
    metalness: 0.98,
    roughness: 0.08,
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    name: "CyanAccentGlow",
    color: new THREE.Color("#38bdf8"),
    emissive: new THREE.Color("#0284c7"),
    emissiveIntensity: 1.15,
    metalness: 0.35,
    roughness: 0.2,
  });

  const tealGlowMat = new THREE.MeshStandardMaterial({
    name: "TealAccentGlow",
    color: new THREE.Color("#14b8a6"),
    emissive: new THREE.Color("#0d9488"),
    emissiveIntensity: 1.05,
    metalness: 0.35,
    roughness: 0.2,
  });

  const blueGlowMat = new THREE.MeshStandardMaterial({
    name: "BlueAccentGlow",
    color: new THREE.Color("#3b82f6"),
    emissive: new THREE.Color("#2563eb"),
    emissiveIntensity: 1.05,
    metalness: 0.35,
    roughness: 0.2,
  });

  const screenPlaceholderMat = new THREE.MeshStandardMaterial({
    name: "ScreenSurface",
    color: new THREE.Color("#ffffff"),
    metalness: 0.08,
    roughness: 0.14,
  });

  // 1. Precision Machined Base Pedestal
  const pedestalGroup = new THREE.Group();
  pedestalGroup.name = "BasePedestal";
  pedestalGroup.position.set(0, -1.16, 0);

  const lathePoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.42, 0.0),
    new THREE.Vector2(1.62, 0.05),
    new THREE.Vector2(1.68, 0.11),
    new THREE.Vector2(1.62, 0.17),
    new THREE.Vector2(1.48, 0.185),
    new THREE.Vector2(0.0, 0.185),
  ];
  const pedestalBody = new THREE.Mesh(new THREE.LatheGeometry(lathePoints, 48), brushedAluminum);
  pedestalBody.name = "PedestalBody";
  pedestalGroup.add(pedestalBody);

  const pedestalMirrorPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(1.36, 1.4, 0.025, 48),
    darkMirrorGlass,
  );
  pedestalMirrorPlate.name = "PedestalMirrorPlate";
  pedestalMirrorPlate.position.y = 0.19;
  pedestalGroup.add(pedestalMirrorPlate);

  const pedestalGlowRing = new THREE.Mesh(new THREE.TorusGeometry(1.53, 0.015, 12, 64), cyanGlowMat);
  pedestalGlowRing.name = "PedestalGlowRing";
  pedestalGlowRing.rotation.x = Math.PI / 2;
  pedestalGlowRing.position.y = 0.18;
  pedestalGroup.add(pedestalGlowRing);

  root.add(pedestalGroup);

  // 2. Flagship Central Studio Display
  const coreGroup = new THREE.Group();
  coreGroup.name = "CoreDisplayGroup";
  coreGroup.position.set(0, 0.05, 0.08);

  const coreChassis = new THREE.Mesh(
    createBeveledPanelGeometry(2.36, 1.46, 0.055, 0.11, 0.02),
    brushedAluminum,
  );
  coreChassis.name = "CoreChassis";
  coreGroup.add(coreChassis);

  const coreBezel = new THREE.Mesh(
    createBeveledPanelGeometry(2.22, 1.33, 0.018, 0.075, 0.008),
    anodizedSlate,
  );
  coreBezel.name = "CoreBezel";
  coreBezel.position.z = 0.036;
  coreGroup.add(coreBezel);

  const coreScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.12, 1.24), screenPlaceholderMat.clone());
  coreScreen.name = "CoreScreen";
  coreScreen.position.z = 0.056;
  coreGroup.add(coreScreen);

  // Floating magnetic spine beneath core display
  const coreStand = new THREE.Mesh(
    createBeveledPanelGeometry(0.46, 0.36, 0.04, 0.05, 0.012),
    brushedAluminum,
  );
  coreStand.name = "CoreStandSpine";
  coreStand.position.set(0, -0.92, -0.05);
  coreStand.rotation.x = -0.18;
  coreGroup.add(coreStand);

  // Subtle top camera/status bar accent
  const topAccentBar = new THREE.Mesh(
    createBeveledPanelGeometry(0.42, 0.022, 0.012, 0.01, 0.004),
    cyanGlowMat,
  );
  topAccentBar.name = "CoreTopAccent";
  topAccentBar.position.set(0, 0.745, 0.01);
  coreGroup.add(topAccentBar);

  root.add(coreGroup);

  // 3. Left Spatial Glass Wing
  const leftWing = new THREE.Group();
  leftWing.name = "LeftWingGroup";
  leftWing.position.set(-1.92, -0.04, 0.28);
  leftWing.rotation.set(0.03, 0.34, 0.02);

  const leftGlassFrame = new THREE.Mesh(
    createBeveledPanelGeometry(1.48, 0.98, 0.038, 0.09, 0.016),
    frostedGlass,
  );
  leftGlassFrame.name = "LeftWingChassis";
  leftWing.add(leftGlassFrame);

  const leftBezel = new THREE.Mesh(
    createBeveledPanelGeometry(1.38, 0.89, 0.014, 0.065, 0.006),
    anodizedSlate,
  );
  leftBezel.name = "LeftWingBezel";
  leftBezel.position.z = 0.028;
  leftWing.add(leftBezel);

  const leftScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.82), screenPlaceholderMat.clone());
  leftScreen.name = "LeftScreen";
  leftScreen.position.z = 0.044;
  leftWing.add(leftScreen);

  const leftEdgeAccent = new THREE.Mesh(
    createBeveledPanelGeometry(0.026, 0.56, 0.026, 0.012, 0.004),
    blueGlowMat,
  );
  leftEdgeAccent.name = "LeftWingAccent";
  leftEdgeAccent.position.set(-0.765, 0, 0);
  leftWing.add(leftEdgeAccent);

  root.add(leftWing);

  // 4. Right Spatial Glass Wing
  const rightWing = new THREE.Group();
  rightWing.name = "RightWingGroup";
  rightWing.position.set(1.92, -0.04, 0.28);
  rightWing.rotation.set(0.03, -0.34, -0.02);

  const rightGlassFrame = new THREE.Mesh(
    createBeveledPanelGeometry(1.48, 0.98, 0.038, 0.09, 0.016),
    frostedGlass,
  );
  rightGlassFrame.name = "RightWingChassis";
  rightWing.add(rightGlassFrame);

  const rightBezel = new THREE.Mesh(
    createBeveledPanelGeometry(1.38, 0.89, 0.014, 0.065, 0.006),
    anodizedSlate,
  );
  rightBezel.name = "RightWingBezel";
  rightBezel.position.z = 0.028;
  rightWing.add(rightBezel);

  const rightScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.82), screenPlaceholderMat.clone());
  rightScreen.name = "RightScreen";
  rightScreen.position.z = 0.044;
  rightWing.add(rightScreen);

  const rightEdgeAccent = new THREE.Mesh(
    createBeveledPanelGeometry(0.026, 0.56, 0.026, 0.012, 0.004),
    tealGlowMat,
  );
  rightEdgeAccent.name = "RightWingAccent";
  rightEdgeAccent.position.set(0.765, 0, 0);
  rightWing.add(rightEdgeAccent);

  root.add(rightWing);

  // 5. Precision Chrome Gyroscopic Rings
  const innerRingGroup = new THREE.Group();
  innerRingGroup.name = "OrbitRingInner";
  innerRingGroup.position.set(0, -0.02, -0.08);
  innerRingGroup.rotation.set(1.26, 0.14, 0.26);

  const innerRingMesh = new THREE.Mesh(new THREE.TorusGeometry(2.12, 0.016, 12, 68), chromeRingMat);
  innerRingMesh.name = "OrbitRingInnerMesh";
  innerRingGroup.add(innerRingMesh);

  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + 0.4;
    const node = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 12), cyanGlowMat);
    node.name = `InnerRingNode_${i}`;
    node.position.set(Math.cos(angle) * 2.12, Math.sin(angle) * 2.12, 0);
    innerRingGroup.add(node);
  }
  root.add(innerRingGroup);

  const outerRingGroup = new THREE.Group();
  outerRingGroup.name = "OrbitRingOuter";
  outerRingGroup.position.set(0, -0.04, -0.14);
  outerRingGroup.rotation.set(1.18, -0.16, -0.32);

  const outerRingMesh = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.012, 10, 72), chromeRingMat);
  outerRingMesh.name = "OrbitRingOuterMesh";
  outerRingGroup.add(outerRingMesh);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI * 2) / 4 + 0.8;
    const node = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), brushedAluminum);
    node.name = `OuterRingNode_${i}`;
    node.position.set(Math.cos(angle) * 2.68, Math.sin(angle) * 2.68, 0);
    outerRingGroup.add(node);
  }
  root.add(outerRingGroup);

  // 6. Faceted Glass Prism Core Emblem
  const prismGroup = new THREE.Group();
  prismGroup.name = "GlassPrismCore";
  prismGroup.position.set(0, 1.12, -0.14);

  const prismOuter = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), frostedGlass);
  prismOuter.name = "GlassPrismOuter";
  prismGroup.add(prismOuter);

  const prismInner = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), cyanGlowMat);
  prismInner.name = "GlassPrismInner";
  prismGroup.add(prismInner);

  root.add(prismGroup);

  // 7. Four Floating Modular Isometric App Tiles
  const moduleSpecs = [
    { name: "ModuleTile_0", pos: [-1.42, 0.86, 0.42], rot: [0.18, 0.36, -0.14], color: "#2563eb" },
    { name: "ModuleTile_1", pos: [1.42, 0.86, 0.42], rot: [0.18, -0.36, 0.14], color: "#0d9488" },
    { name: "ModuleTile_2", pos: [-1.26, -0.78, 0.72], rot: [-0.2, 0.28, 0.12], color: "#4f46e5" },
    { name: "ModuleTile_3", pos: [1.26, -0.78, 0.72], rot: [-0.2, -0.28, -0.12], color: "#10b981" },
  ];

  moduleSpecs.forEach((spec) => {
    const tileGroup = new THREE.Group();
    tileGroup.name = spec.name;
    tileGroup.position.set(...spec.pos);
    tileGroup.rotation.set(...spec.rot);

    const tileShell = new THREE.Mesh(
      createBeveledPanelGeometry(0.42, 0.42, 0.08, 0.08, 0.016),
      frostedGlass,
    );
    tileShell.name = `${spec.name}_Shell`;
    tileGroup.add(tileShell);

    const tileCoreMat = new THREE.MeshStandardMaterial({
      name: `${spec.name}_CoreMat`,
      color: new THREE.Color(spec.color),
      emissive: new THREE.Color(spec.color),
      emissiveIntensity: 0.42,
      metalness: 0.45,
      roughness: 0.16,
    });
    const tileCore = new THREE.Mesh(
      createBeveledPanelGeometry(0.24, 0.24, 0.045, 0.05, 0.008),
      tileCoreMat,
    );
    tileCore.name = `${spec.name}_Core`;
    tileCore.position.z = 0.036;
    tileGroup.add(tileCore);

    root.add(tileGroup);
  });

  return scene;
}

async function main() {
  const scene = buildDaysheetHubScene();
  const exporter = new GLTFExporter();
  const outDir = path.resolve("public", "models");
  const outFile = path.join(outDir, "daysheet-hub.glb");
  fs.mkdirSync(outDir, { recursive: true });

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
  console.log(`Generated Blender-compatible GLB: ${outFile} (${sizeKb} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
