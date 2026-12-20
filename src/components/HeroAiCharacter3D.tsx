import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ThemeMode } from '../App';

interface HeroAiCharacter3DProps {
  theme: ThemeMode;
}

const THOUGHT_STATES = [
  'Ready for your FAQs',
  'Docs & Images RAG Ready',
  'Prompt Guardrails Active',
];

// Reusable module-scope math scratch values (zero GC allocations in animation loop)
const _vec3 = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createFleeceBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    // Subtle woven cotton-fleece micro-grain
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const checker = ((x + y) / 2) % 2 === 0 ? 18 : -16;
        const grain = ((x * 37 + y * 17) % 19) - 9;
        const val = Math.max(0, Math.min(255, 128 + checker + grain));
        ctx.fillStyle = `rgb(${val},${val},${val})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0, 20, 45, 0.42)');
    grad.addColorStop(0.55, 'rgba(0, 20, 45, 0.16)');
    grad.addColorStop(1, 'rgba(0, 20, 45, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDocCardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFF9F0';
    ctx.fillRect(0, 0, 128, 160);
    ctx.fillStyle = '#7A5A32';
    ctx.fillRect(16, 22, 56, 10);
    ctx.fillStyle = '#002147';
    ctx.fillRect(16, 48, 92, 7);
    ctx.fillRect(16, 66, 82, 7);
    ctx.fillRect(16, 84, 68, 7);
    ctx.fillRect(16, 102, 86, 7);
    ctx.fillStyle = '#D2B48C';
    ctx.beginPath();
    ctx.arc(98, 27, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export default function HeroAiCharacter3D({ theme }: HeroAiCharacter3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  themeRef.current = theme;

  const [thoughtIndex, setThoughtIndex] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);

  // Refs synced dynamically on Light/Dark theme switch without rebuilding WebGL
  const themeApplierRef = useRef<((mode: ThemeMode) => void) | null>(null);
  const interactionStateRef = useRef({
    pointerX: 0,
    pointerY: 0,
    isDragging: false,
    dragStartX: 0,
    targetYaw: 0.14,
    currentYaw: 0.14,
    exciteTimer: 0,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initWidth = Math.max(container.clientWidth, 320);
    const initHeight = Math.max(container.clientHeight, 320);
    renderer.setSize(initWidth, initHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(themeRef.current === 'dark' ? '#041E42' : '#EFE4D2');
    scene.fog = new THREE.Fog(themeRef.current === 'dark' ? '#041E42' : '#EFE4D2', 9, 18);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, initWidth / initHeight, 0.1, 40);
    camera.position.set(0, 1.55, 5.15);
    camera.lookAt(0, 1.25, 0);

    // Three-point warm/cool studio lighting rig
    const hemiLight = new THREE.HemisphereLight('#FFF5E4', '#163B68', 0.95);
    hemiLight.position.set(0, 6, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF3DC', 2.15);
    keyLight.position.set(3.2, 5.2, 4.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.5;
    keyLight.shadow.camera.right = 2.5;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -1.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#D2B48C', 1.15);
    rimLight.position.set(-3.8, 3.2, -3.2);
    scene.add(rimLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const fleeceBumpTex = createFleeceBumpTexture(maxAnisotropy);
    const shadowTex = createContactShadowTexture();
    const docTex = createDocCardTexture(maxAnisotropy);

    // Shared PBR Material Library
    const hoodieMat = new THREE.MeshStandardMaterial({
      color: '#002147',
      roughness: 0.86,
      metalness: 0.04,
      bumpMap: fleeceBumpTex,
      bumpScale: 0.018,
    });
    const hoodieTrimMat = new THREE.MeshStandardMaterial({
      color: '#D2B48C',
      roughness: 0.72,
      metalness: 0.08,
    });
    const capCrownMat = new THREE.MeshStandardMaterial({
      color: '#D2B48C',
      roughness: 0.78,
      metalness: 0.05,
      bumpMap: fleeceBumpTex,
      bumpScale: 0.012,
    });
    const capBrimMat = new THREE.MeshStandardMaterial({
      color: '#002147',
      roughness: 0.65,
      metalness: 0.08,
    });
    const headShellMat = new THREE.MeshStandardMaterial({
      color: '#FFF9F0',
      roughness: 0.28,
      metalness: 0.14,
    });
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: '#061932',
      roughness: 0.12,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const brassMetalMat = new THREE.MeshStandardMaterial({
      color: '#D2B48C',
      roughness: 0.22,
      metalness: 0.88,
    });
    const eyeGlowMat = new THREE.MeshStandardMaterial({
      color: '#FFF7E8',
      emissive: '#F5DFB8',
      emissiveIntensity: 1.45,
      roughness: 0.2,
    });
    const shoeSoleMat = new THREE.MeshStandardMaterial({
      color: '#FFF9F0',
      roughness: 0.45,
      metalness: 0.05,
    });
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#E5D5BC',
      roughness: 0.65,
      metalness: 0.08,
    });

    // Grounded Studio Plinth + Contact Shadow
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const plinthGeo = new THREE.CylinderGeometry(1.18, 1.28, 0.18, 48);
    const plinthMesh = new THREE.Mesh(plinthGeo, pedestalMat);
    plinthMesh.position.y = -0.09;
    plinthMesh.receiveShadow = !isSoftwareGl;
    stageGroup.add(plinthMesh);

    const plinthRimGeo = new THREE.TorusGeometry(1.19, 0.024, 14, 48);
    const plinthRimMesh = new THREE.Mesh(plinthRimGeo, brassMetalMat);
    plinthRimMesh.rotation.x = Math.PI / 2;
    plinthRimMesh.position.y = 0.004;
    stageGroup.add(plinthRimMesh);

    const shadowGeo = new THREE.PlaneGeometry(1.65, 1.65);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.016;
    stageGroup.add(contactShadow);

    // Character Root Group (pivot at bottom-center above plinth)
    const characterRoot = new THREE.Group();
    characterRoot.position.y = 0.05;
    stageGroup.add(characterRoot);

    const bodyBobGroup = new THREE.Group();
    characterRoot.add(bodyBobGroup);

    // 1. Sneakers / Boots resting flush at bottom of character
    const bootUpperGeo = new THREE.CapsuleGeometry(0.145, 0.18, 8, 16);
    const bootSoleGeo = new THREE.CylinderGeometry(0.175, 0.185, 0.06, 20);
    [-0.25, 0.25].forEach((xOffset) => {
      const boot = new THREE.Group();
      boot.position.set(xOffset, 0.12, 0.05);

      const sole = new THREE.Mesh(bootSoleGeo, shoeSoleMat);
      sole.position.y = -0.06;
      sole.scale.set(1, 1, 1.32);
      sole.castShadow = !isSoftwareGl;
      boot.add(sole);

      const upper = new THREE.Mesh(bootUpperGeo, capBrimMat);
      upper.rotation.x = Math.PI / 2;
      upper.position.set(0, 0.03, 0.03);
      upper.castShadow = !isSoftwareGl;
      boot.add(upper);

      bodyBobGroup.add(boot);
    });

    // 2. Cozy Hoodie Torso (LatheGeometry silhouette + ribbed hem + kangaroo pocket + drawstrings + back hood)
    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 0.28;
    bodyBobGroup.add(torsoGroup);

    const torsoProfile = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.46, 0.02),
      new THREE.Vector2(0.51, 0.18),
      new THREE.Vector2(0.54, 0.45),
      new THREE.Vector2(0.52, 0.72),
      new THREE.Vector2(0.43, 0.92),
      new THREE.Vector2(0.28, 1.0),
      new THREE.Vector2(0.01, 1.02),
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoProfile, 32);
    const torsoMesh = new THREE.Mesh(torsoGeo, hoodieMat);
    torsoMesh.scale.set(1.06, 1.0, 0.88);
    torsoMesh.castShadow = !isSoftwareGl;
    torsoMesh.receiveShadow = !isSoftwareGl;
    torsoGroup.add(torsoMesh);

    // Ribbed Waistband Hem
    const hemGeo = new THREE.TorusGeometry(0.455, 0.065, 14, 32);
    const hemMesh = new THREE.Mesh(hemGeo, hoodieMat);
    hemMesh.rotation.x = Math.PI / 2;
    hemMesh.position.y = 0.05;
    hemMesh.scale.set(1.06, 0.88, 1.0);
    torsoGroup.add(hemMesh);

    // Front Kangaroo Pocket (beveled ExtrudeGeometry curving slightly forward)
    const pocketShape = new THREE.Shape();
    pocketShape.moveTo(-0.26, 0);
    pocketShape.lineTo(0.26, 0);
    pocketShape.lineTo(0.21, 0.24);
    pocketShape.lineTo(-0.21, 0.24);
    pocketShape.closePath();

    const pocketGeo = new THREE.ExtrudeGeometry(pocketShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 3,
    });
    const pocketMesh = new THREE.Mesh(pocketGeo, hoodieMat);
    pocketMesh.position.set(0, 0.14, 0.42);
    pocketMesh.rotation.x = -0.1;
    pocketMesh.castShadow = !isSoftwareGl;
    torsoGroup.add(pocketMesh);

    // Contrast pocket piping bar
    const pocketTrimGeo = new THREE.BoxGeometry(0.41, 0.026, 0.025);
    const pocketTrim = new THREE.Mesh(pocketTrimGeo, hoodieTrimMat);
    pocketTrim.position.set(0, 0.38, 0.465);
    torsoGroup.add(pocketTrim);

    // Chest mini AI emblem badge on left chest
    const emblemGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.02, 20);
    const emblemMesh = new THREE.Mesh(emblemGeo, brassMetalMat);
    emblemMesh.rotation.x = Math.PI / 2;
    emblemMesh.position.set(-0.22, 0.68, 0.46);
    torsoGroup.add(emblemMesh);

    // Hoodie Neck Cowl / Rolled Collar
    const collarGeo = new THREE.TorusGeometry(0.37, 0.105, 16, 32);
    const collarMesh = new THREE.Mesh(collarGeo, hoodieMat);
    collarMesh.rotation.x = Math.PI / 2 + 0.16;
    collarMesh.position.set(0, 0.96, 0.02);
    collarMesh.scale.set(1.06, 0.92, 1.0);
    collarMesh.castShadow = !isSoftwareGl;
    torsoGroup.add(collarMesh);

    // Draped Back Hood resting behind shoulders (clearly visible from front & when rotated!)
    const backHoodGeo = new THREE.SphereGeometry(0.42, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const backHoodMesh = new THREE.Mesh(backHoodGeo, hoodieMat);
    backHoodMesh.position.set(0, 0.96, -0.22);
    backHoodMesh.rotation.x = -1.15;
    backHoodMesh.scale.set(1.1, 0.9, 0.72);
    backHoodMesh.castShadow = !isSoftwareGl;
    torsoGroup.add(backHoodMesh);

    // Hoodie Drawstrings + Metallic Aglets
    [-0.11, 0.11].forEach((xSide, i) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(xSide, 0.94, 0.36),
        new THREE.Vector3(xSide * 1.15, 0.76, 0.47),
        new THREE.Vector3(xSide * 1.08, 0.56, 0.475 + i * 0.01),
      ]);
      const cordGeo = new THREE.TubeGeometry(curve, 12, 0.016, 8, false);
      const cordMesh = new THREE.Mesh(cordGeo, hoodieTrimMat);
      torsoGroup.add(cordMesh);

      const agletGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.055, 10);
      const agletMesh = new THREE.Mesh(agletGeo, brassMetalMat);
      agletMesh.position.set(xSide * 1.08, 0.54, 0.475 + i * 0.01);
      torsoGroup.add(agletMesh);
    });

    // 3. Articulated Hoodie Arms & Hands
    const createHoodieArm = (side: -1 | 1) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.55, 0.84, 0.02);

      const sleeveGeo = new THREE.CapsuleGeometry(0.145, 0.36, 8, 16);
      const sleeveMesh = new THREE.Mesh(sleeveGeo, hoodieMat);
      sleeveMesh.position.set(side * 0.08, -0.22, 0.04);
      sleeveMesh.rotation.z = side * 0.32;
      sleeveMesh.castShadow = !isSoftwareGl;
      shoulderPivot.add(sleeveMesh);

      const cuffGeo = new THREE.CylinderGeometry(0.125, 0.135, 0.075, 18);
      const cuffMesh = new THREE.Mesh(cuffGeo, hoodieTrimMat);
      cuffMesh.position.set(side * 0.16, -0.42, 0.06);
      cuffMesh.rotation.z = side * 0.32;
      shoulderPivot.add(cuffMesh);

      const handGeo = new THREE.SphereGeometry(0.11, 16, 16);
      const handMesh = new THREE.Mesh(handGeo, headShellMat);
      handMesh.position.set(side * 0.19, -0.51, 0.08);
      handMesh.scale.set(0.95, 1.08, 0.9);
      handMesh.castShadow = !isSoftwareGl;
      shoulderPivot.add(handMesh);

      return shoulderPivot;
    };

    const leftArmPivot = createHoodieArm(-1);
    torsoGroup.add(leftArmPivot);

    const rightArmPivot = createHoodieArm(1);
    // Raise right arm into a welcoming wave pose
    rightArmPivot.rotation.z = 2.15;
    rightArmPivot.rotation.x = 0.25;
    torsoGroup.add(rightArmPivot);

    // 4. Head, Expressive Glossy Visor, Glowing Eyes, and Baseball Cap
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.46, 0.03);
    bodyBobGroup.add(headPivot);

    // Head Shell (rounded tech sphere)
    const headGeo = new THREE.SphereGeometry(0.49, 32, 24);
    const headMesh = new THREE.Mesh(headGeo, headShellMat);
    headMesh.scale.set(1.08, 0.94, 0.98);
    headMesh.castShadow = !isSoftwareGl;
    headMesh.receiveShadow = !isSoftwareGl;
    headPivot.add(headMesh);

    // Side Ear Headphones / Pods
    [-0.53, 0.53].forEach((xSide) => {
      const earGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.09, 20);
      const earMesh = new THREE.Mesh(earGeo, brassMetalMat);
      earMesh.rotation.z = Math.PI / 2;
      earMesh.position.set(xSide, -0.02, 0);
      earMesh.castShadow = !isSoftwareGl;
      headPivot.add(earMesh);
    });

    // Glossy Dark Visor Faceplate (phi = PI/2 centers directly on +Z front in Three.js SphereGeometry)
    const visorGeo = new THREE.SphereGeometry(
      0.46,
      32,
      22,
      Math.PI / 2 - Math.PI * 0.34,
      Math.PI * 0.68,
      Math.PI * 0.3,
      Math.PI * 0.42,
    );
    const visorMesh = new THREE.Mesh(visorGeo, visorMat);
    visorMesh.position.set(0, -0.025, 0.025);
    visorMesh.scale.set(0.96, 0.84, 1.08);
    headPivot.add(visorMesh);

    // Glowing Eyes + Happy Smile mounted flush on the front of the Glossy Visor
    const faceFeaturesGroup = new THREE.Group();
    faceFeaturesGroup.position.set(0, -0.025, 0.495);
    headPivot.add(faceFeaturesGroup);

    const eyeGeo = new THREE.CapsuleGeometry(0.042, 0.068, 6, 12);
    const leftEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    leftEye.position.set(-0.145, 0.032, 0.014);
    faceFeaturesGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    rightEye.position.set(0.145, 0.032, 0.014);
    faceFeaturesGroup.add(rightEye);

    const smileGeo = new THREE.TorusGeometry(0.068, 0.016, 10, 20, Math.PI * 0.8);
    const smileMesh = new THREE.Mesh(smileGeo, eyeGlowMat);
    smileMesh.rotation.z = Math.PI + Math.PI * 0.1;
    smileMesh.position.set(0, -0.068, 0.026);
    faceFeaturesGroup.add(smileMesh);

    // 5. Layered Baseball Cap worn neatly on top of the Head!
    const capGroup = new THREE.Group();
    capGroup.position.set(0, 0.22, -0.01);
    capGroup.rotation.x = -0.15; // Stylish slight tilt upward so visor & face stay cleanly visible
    headPivot.add(capGroup);

    // Cap 6-panel Dome Crown
    const capCrownGeo = new THREE.SphereGeometry(0.515, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const capCrownMesh = new THREE.Mesh(capCrownGeo, capCrownMat);
    capCrownMesh.scale.set(1.07, 0.84, 1.03);
    capCrownMesh.castShadow = !isSoftwareGl;
    capGroup.add(capCrownMesh);

    // Cap Base Band Trim wrapping forehead & sides
    const capBandGeo = new THREE.TorusGeometry(0.505, 0.024, 12, 36);
    const capBandMesh = new THREE.Mesh(capBandGeo, capBrimMat);
    capBandMesh.rotation.x = Math.PI / 2;
    capBandMesh.position.y = -0.02;
    capBandMesh.scale.set(1.07, 1.03, 1.0);
    capGroup.add(capBandMesh);

    // Top Cap Squatchee Button
    const capButtonGeo = new THREE.SphereGeometry(0.055, 16, 12);
    const capButton = new THREE.Mesh(capButtonGeo, capBrimMat);
    capButton.position.y = 0.43;
    capButton.scale.set(1.1, 0.55, 1.1);
    capGroup.add(capButton);

    // Front Diamond AI Emblem on Cap Crown
    const capLogoGeo = new THREE.OctahedronGeometry(0.068, 0);
    const capLogoMesh = new THREE.Mesh(capLogoGeo, brassMetalMat);
    capLogoMesh.position.set(0, 0.16, 0.515);
    capLogoMesh.scale.set(1.0, 1.25, 0.45);
    capGroup.add(capLogoMesh);

    // Curved Baseball Cap Visor / Brim (ExtrudeGeometry shaped into a clean peaked cap bill)
    const brimShape = new THREE.Shape();
    brimShape.moveTo(-0.46, 0.02);
    brimShape.quadraticCurveTo(0, 0.14, 0.46, 0.02);
    brimShape.bezierCurveTo(0.45, 0.42, 0.24, 0.62, 0, 0.64);
    brimShape.bezierCurveTo(-0.24, 0.62, -0.45, 0.42, -0.46, 0.02);

    const brimGeo = new THREE.ExtrudeGeometry(brimShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    const brimMesh = new THREE.Mesh(brimGeo, capBrimMat);
    brimMesh.rotation.x = Math.PI / 2 + 0.14;
    brimMesh.position.set(0, 0.02, 0.24);
    brimMesh.castShadow = !isSoftwareGl;
    capGroup.add(brimMesh);

    // 6. Subtle Orbiting 3D RAG Document Slate & Security Shield Accents
    const docGroup = new THREE.Group();
    docGroup.position.set(-1.12, 1.38, -0.15);
    stageGroup.add(docGroup);

    const docGeo = new THREE.BoxGeometry(0.42, 0.52, 0.045);
    const docSlateMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: docTex,
      roughness: 0.45,
      metalness: 0.06,
    });
    const docMesh = new THREE.Mesh(docGeo, docSlateMat);
    docMesh.castShadow = !isSoftwareGl;
    docGroup.add(docMesh);

    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(1.14, 1.34, -0.1);
    stageGroup.add(shieldGroup);

    const shieldShape = new THREE.Shape();
    shieldShape.moveTo(0, 0.24);
    shieldShape.lineTo(0.2, 0.16);
    shieldShape.quadraticCurveTo(0.21, -0.08, 0, -0.24);
    shieldShape.quadraticCurveTo(-0.21, -0.08, -0.2, 0.16);
    shieldShape.closePath();

    const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: 2,
    });
    const shieldMesh = new THREE.Mesh(shieldGeo, brassMetalMat);
    shieldMesh.castShadow = !isSoftwareGl;
    shieldGroup.add(shieldMesh);

    // Theme Updater (Light Mode: Cream stage + Oxford Navy hoodie + Tan cap; Dark Mode: Navy stage + Cream hoodie + Tan cap)
    const applyThemeColors = (mode: ThemeMode) => {
      const dark = mode === 'dark';
      const bgColor = dark ? '#052248' : '#EFE4D2';
      scene.background = new THREE.Color(bgColor);
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.set(bgColor);
      }

      if (dark) {
        hoodieMat.color.set('#F7EFE2'); // Crisp Cream Hoodie against Navy stage
        hoodieTrimMat.color.set('#D2B48C');
        capCrownMat.color.set('#D2B48C'); // Tan Cap Crown
        capBrimMat.color.set('#0E3A70'); // Deep Oxford Cap Brim & Sneakers
        headShellMat.color.set('#E8DFCE');
        pedestalMat.color.set('#0C3161');
        hemiLight.color.set('#FFF5E4');
        hemiLight.groundColor.set('#082347');
      } else {
        hoodieMat.color.set('#002147'); // Oxford Navy Hoodie against Cream stage
        hoodieTrimMat.color.set('#D2B48C');
        capCrownMat.color.set('#D2B48C'); // Warm Tan Cap Crown
        capBrimMat.color.set('#002147'); // Oxford Navy Cap Brim & Sneakers
        headShellMat.color.set('#FFF9F0');
        pedestalMat.color.set('#E5D5BC');
        hemiLight.color.set('#FFF9F0');
        hemiLight.groundColor.set('#7A5A32');
      }
    };

    themeApplierRef.current = applyThemeColors;
    applyThemeColors(themeRef.current);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ResizeObserver for crisp responsive framing
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 240);
      const h = Math.max(Math.floor(entry.contentRect.height), 240);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Paced Animation Loop (handles both GPU rAF and Software WebGL afterDraw cleanly)
    let lastTimeMs = performance.now();
    let elapsedTotal = 0;
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;

      const nowMs = performance.now();
      const delta = Math.min(Math.max((nowMs - lastTimeMs) / 1000, 0.001), 0.1);
      lastTimeMs = nowMs;
      elapsedTotal += delta;
      const iState = interactionStateRef.current;

      if (iState.exciteTimer > 0) {
        iState.exciteTimer = Math.max(0, iState.exciteTimer - delta);
      }

      // Smooth yaw damping for pointer drag + idle sway
      iState.currentYaw = THREE.MathUtils.damp(
        iState.currentYaw,
        iState.targetYaw,
        6,
        delta,
      );
      characterRoot.rotation.y = iState.currentYaw + Math.sin(elapsedTotal * 0.85) * 0.06;

      // Floating levitation & contact shadow scale
      const bounceBoost =
        iState.exciteTimer > 0 ? Math.abs(Math.sin(elapsedTotal * 12)) * 0.08 : 0;
      const floatY = Math.sin(elapsedTotal * 2.1) * 0.045 + bounceBoost;
      bodyBobGroup.position.y = floatY;

      const shadowScale = 1 - floatY * 1.4;
      contactShadow.scale.set(shadowScale, shadowScale, 1);

      // Right Arm Greeting Wave (faster when excited/clicked)
      const waveSpeed = iState.exciteTimer > 0 ? 11.5 : 3.4;
      const waveAmp = iState.exciteTimer > 0 ? 0.36 : 0.22;
      rightArmPivot.rotation.z = 2.18 + Math.sin(elapsedTotal * waveSpeed) * waveAmp;
      leftArmPivot.rotation.z = Math.sin(elapsedTotal * 2.1) * 0.06;

      // Head tracks cursor subtly
      const targetHeadYaw = iState.pointerX * 0.26;
      const targetHeadPitch = -iState.pointerY * 0.16;
      headPivot.rotation.y = THREE.MathUtils.damp(headPivot.rotation.y, targetHeadYaw, 7, delta);
      headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, targetHeadPitch, 7, delta);

      // Eye tracking + Periodic Natural Blink
      const blinkCycle = elapsedTotal % 4.2;
      const isBlinking = blinkCycle > 4.02;
      const targetEyeY = isBlinking ? 0.12 : 1.0;
      leftEye.scale.y = THREE.MathUtils.damp(leftEye.scale.y, targetEyeY, 22, delta);
      rightEye.scale.y = THREE.MathUtils.damp(rightEye.scale.y, targetEyeY, 22, delta);

      _vec3.set(iState.pointerX * 0.028, iState.pointerY * 0.022, 0.495);
      faceFeaturesGroup.position.x = THREE.MathUtils.damp(
        faceFeaturesGroup.position.x,
        _vec3.x,
        10,
        delta,
      );
      faceFeaturesGroup.position.y = THREE.MathUtils.damp(
        faceFeaturesGroup.position.y,
        -0.025 + _vec3.y,
        10,
        delta,
      );

      // Orbiting 3D RAG Document Slate & Security Shield
      docGroup.position.y = 1.38 + Math.sin(elapsedTotal * 1.9 + 0.5) * 0.09;
      docGroup.rotation.y = 0.28 + Math.sin(elapsedTotal * 1.1) * 0.16;
      docGroup.rotation.z = Math.sin(elapsedTotal * 1.5) * 0.06;

      shieldGroup.position.y = 1.34 + Math.cos(elapsedTotal * 1.8) * 0.085;
      shieldGroup.rotation.y = -0.28 + Math.cos(elapsedTotal * 1.2) * 0.18;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      themeApplierRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });

      fleeceBumpTex.dispose();
      shadowTex.dispose();
      docTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Dynamically update 3D materials & stage colors when Light/Dark mode toggles
  useEffect(() => {
    themeApplierRef.current?.(theme);
  }, [theme]);

  if (webglFailed) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center bg-[var(--vf-surface)] p-8 text-center lg:min-h-[390px]">
        <p className="font-display text-xl text-[var(--vf-text)]">VelvetFAQ 3D Companion</p>
        <p className="mt-2 text-xs text-[var(--vf-text-muted)]">
          WebGL rendering is unavailable in this browser view.
        </p>
      </div>
    );
  }

  return (
    <div
      data-testid="hero-ai-character"
      className="relative aspect-video w-full cursor-grab active:cursor-grabbing select-none overflow-hidden lg:min-h-[395px]"
      role="img"
      aria-label="Interactive 3D animated AI assistant character wearing a cozy hoodie and baseball cap, waving beside floating document and security shield icons"
      onPointerDown={(e) => {
        interactionStateRef.current.isDragging = true;
        interactionStateRef.current.dragStartX = e.clientX;
      }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        interactionStateRef.current.pointerX = Math.max(-1, Math.min(1, nx));
        interactionStateRef.current.pointerY = Math.max(-1, Math.min(1, -ny));

        if (interactionStateRef.current.isDragging) {
          const dx = e.clientX - interactionStateRef.current.dragStartX;
          interactionStateRef.current.dragStartX = e.clientX;
          interactionStateRef.current.targetYaw += dx * 0.012;
        }
      }}
      onPointerUp={() => {
        if (interactionStateRef.current.isDragging) {
          interactionStateRef.current.isDragging = false;
        }
      }}
      onPointerLeave={() => {
        interactionStateRef.current.isDragging = false;
        interactionStateRef.current.pointerX = 0;
        interactionStateRef.current.pointerY = 0;
      }}
      onClick={() => {
        interactionStateRef.current.exciteTimer = 1.25;
        setThoughtIndex((prev) => (prev + 1) % THOUGHT_STATES.length);
      }}
    >
      {/* Dedicated empty Three.js WebGL mount container */}
      <div ref={mountRef} className="h-full w-full" />

      {/* Clean static status badge at top-right (no pulsating dots, no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-4 right-4 z-10 rounded-xl border border-[var(--vf-border)] bg-[var(--vf-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--vf-text)] shadow-sm">
        <span>{THOUGHT_STATES[thoughtIndex]}</span>
      </div>
    </div>
  );
}
