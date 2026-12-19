import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { loadLola } from "./lolaModel";

/** cor do brilho dos olhos da Lola 3D, por assunto */
const LOLA_EYES: Record<RobotTint, number> = { default: 0xa64dff, stefanini: 0x8f5cff, shark: 0xb36bff };
/** posição dos olhos em relação ao osso da cabeça (unidades da cena) */
const EYE = { gap: 0.155, x: 0.095, up: 0.075, r: 0.068 };
interface EyeAnchor {
  mesh: THREE.SkinnedMesh;
  idx: [number, number, number];
  bary: THREE.Vector3;
  eye: THREE.Object3D;
}
const _eyeV = new THREE.Vector3();
const _eyeP = new THREE.Vector3();
const _eyeN = new THREE.Vector3();
const _toCam = new THREE.Vector3();
/** animação do corpo para cada gesto */
const LOLA_CLIP: Record<RobotMode, string> = { idle: "idle", wave: "jump", spin: "run_inplace", flip: "jump", dance: "walk_inplace", nod: "idle", look: "turn_left" };

/** Gestos que o robô faz parado sobre a base */
export type RobotMode = "idle" | "wave" | "spin" | "flip" | "dance" | "nod" | "look";

/** Duração (ms) de cada gesto */
export const GESTURE_MS: Record<RobotMode, number> = {
  idle: 2600,
  wave: 2200,
  spin: 1300,
  flip: 1100,
  dance: 2600,
  nod: 1600,
  look: 2600,
};

/** cor da Lola: padrão (verde-limão), Stefanini (azul) ou Shark (roxo) */
export type RobotTint = "default" | "stefanini" | "shark";

type Palette = { main: number; light: number; glow: [number, number]; dim: [number, number]; orb: [number, number]; dots: [number, number]; beam: number };
const PALETTES: Record<RobotTint, Palette> = {
  default: { main: 0xffffff, light: 0xffffff, glow: [0xffffff, 0xffffff], dim: [0xff6b6b, 0xff6b6b], orb: [0xffd0cc, 0xff6b6b], dots: [0xe6ff9a, 0xc8ff3a], beam: 0xffffff },
  stefanini: { main: 0x9cb4ff, light: 0xffffff, glow: [0xa9c1ff, 0x4b7bff], dim: [0x8aa6f8, 0x3563e8], orb: [0xc2d3ff, 0x4b7bff], dots: [0xc9d7ff, 0x5b85ff], beam: 0x6b93ff },
  shark: { main: 0xc7a8ff, light: 0xffffff, glow: [0xcdb6ff, 0x9b6bff], dim: [0xb197f5, 0x7c4ddb], orb: [0xdccbff, 0x9b6bff], dots: [0xe0d4ff, 0xa07cff], beam: 0xa98bf5 },
};

interface Robot3DProps {
  mode: RobotMode;
  tint?: RobotTint;
  /** gorro de Papai Noel */
  christmas?: boolean;
  width: number;
  height: number;
  /** distância (px) do topo do canvas até a ponta das antenas — usada para posicionar o balão */
  onHeadTop?: (px: number) => void;
  /** ponteiro sobre o robô: gira mais rápido, dá um pulinho e os olhos brilham mais */
  hover?: boolean;
}

const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const approach = (cur: number, target: number, k: number) => cur + (target - cur) * Math.min(1, k);


/* ---------- expressões da tela (como na ficha do personagem) ---------- */
export type Face = "neutro" | "feliz" | "animado" | "surpreso" | "desconfiado" | "pensando" | "carinhoso" | "bravo" | "piscando";
const FACE_BY_MODE: Record<RobotMode, Face> = { idle: "neutro", wave: "feliz", spin: "animado", flip: "surpreso", dance: "carinhoso", nod: "feliz", look: "desconfiado" };

function drawFace(c: HTMLCanvasElement, f: Face) {
  const g = c.getContext("2d")!;
  const W = c.width;
  const H = c.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = "#fff";
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  g.lineJoin = "round";
  const pill = (x: number, y: number, w: number, h: number) => {
    g.beginPath();
    g.roundRect(x - w / 2, y - h / 2, w, h, Math.min(w, h) * 0.45);
    g.fill();
  };
  const L = W * 0.33;
  const Rx = W * 0.67;
  const cy = H * 0.5;
  // duas passadas: brilho difuso e traço nítido
  for (const pass of [0, 1]) {
    g.shadowColor = "#fff";
    g.shadowBlur = pass ? 10 : 46;
    g.globalAlpha = pass ? 1 : 0.6;
    g.lineWidth = 30;
    if (f === "neutro")
      [W * 0.39, W * 0.61].forEach((x) => {
        g.beginPath();
        g.roundRect(x - 52, cy - 8, 104, 96, 14);
        g.fill();
      });
    else if (f === "piscando") [W * 0.39, W * 0.61].forEach((x) => pill(x, cy + 48, 100, 16));
    else if (f === "feliz" || f === "animado") {
      [L, Rx].forEach((x) => {
        g.beginPath();
        g.arc(x, cy + 24, 44, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      });
      if (f === "animado")
        [L, Rx].forEach((x) => {
          g.lineWidth = 10;
          g.beginPath();
          g.moveTo(x - 30, cy + 64);
          g.lineTo(x + 30, cy + 64);
          g.stroke();
          g.lineWidth = 30;
        });
    } else if (f === "surpreso") {
      pill(W / 2, cy - 22, 40, 120);
      g.beginPath();
      g.arc(W / 2, cy + 80, 22, 0, Math.PI * 2);
      g.fill();
    } else if (f === "desconfiado") [L, Rx].forEach((x) => pill(x, cy + 14, 96, 30));
    else if (f === "pensando")
      [W * 0.36, W * 0.5, W * 0.64].forEach((x) => {
        g.beginPath();
        g.arc(x, cy + 10, 16, 0, Math.PI * 2);
        g.fill();
      });
    else if (f === "carinhoso") {
      const x = W / 2;
      const y = cy - 10;
      g.beginPath();
      g.moveTo(x, y + 70);
      g.bezierCurveTo(x - 120, y - 10, x - 60, y - 90, x, y - 30);
      g.bezierCurveTo(x + 60, y - 90, x + 120, y - 10, x, y + 70);
      g.fill();
    } else if (f === "bravo")
      [L, Rx].forEach((x, i) => {
        g.beginPath();
        const s = i ? -1 : 1;
        g.moveTo(x - 50, cy - 10 - s * 22);
        g.lineTo(x + 50, cy - 10 + s * 22);
        g.lineTo(x + 40 * s, cy + 40);
        g.closePath();
        g.fill();
      });
  }
  g.globalAlpha = 1;
  g.shadowBlur = 0;
}

/** placa de cantos bem arredondados com borda abaulada (tela, moldura) */
function roundedPlate(w: number, h: number, r: number, depth: number, bevel: number) {
  const sh = new THREE.Shape();
  const x = -w / 2 + bevel;
  const y = -h / 2 + bevel;
  const W = w - bevel * 2;
  const H = h - bevel * 2;
  const rr = Math.min(r, W / 2, H / 2);
  sh.moveTo(x + rr, y);
  sh.lineTo(x + W - rr, y);
  sh.quadraticCurveTo(x + W, y, x + W, y + rr);
  sh.lineTo(x + W, y + H - rr);
  sh.quadraticCurveTo(x + W, y + H, x + W - rr, y + H);
  sh.lineTo(x + rr, y + H);
  sh.quadraticCurveTo(x, y + H, x, y + H - rr);
  sh.lineTo(x, y + rr);
  sh.quadraticCurveTo(x, y, x + rr, y);
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0.006, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 10, curveSegments: 24 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/* ---------- robô cabeção: cabeça grande arredondada, tela preta, corpo pequeno ---------- */
function buildRobot(_christmas: boolean) {
  const shell = new THREE.MeshPhysicalMaterial({ color: 0x44474b, roughness: 0.62, metalness: 0, clearcoat: 0.2, clearcoatRoughness: 0.5, envMapIntensity: 0.35 });
  const shellDark = new THREE.MeshPhysicalMaterial({ color: 0x393c40, roughness: 0.6, clearcoat: 0.15, envMapIntensity: 0.3 });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x2c2e31, roughness: 0.8 });
  const screen = new THREE.MeshPhysicalMaterial({ color: 0x1b1c1e, roughness: 0.12, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.55 });
  const bezel = new THREE.MeshPhysicalMaterial({ color: 0x303235, roughness: 0.6, clearcoat: 0.2, envMapIntensity: 0.3 });
  // olhos: o tom muda com o assunto (a paleta controla estes materiais)
  const glow = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.25 });
  const glowDim = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff });
  const orbMat = glow;
  const blue = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const lightBlue = new THREE.MeshStandardMaterial({ color: 0xffffff });

  const pivot = new THREE.Group();
  pivot.position.y = 0.68;
  const inner = new THREE.Group();
  inner.position.y = -0.68;
  pivot.add(inner);

  /* perninhas curtas e corpo pequeno */
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.29, 0.3, 0.44, 8, 0.13), shell);
    leg.position.set(sx * 0.155, -0.8, 0.02);
    inner.add(leg);
  }
  const torso = new THREE.Mesh(new RoundedBoxGeometry(0.64, 0.6, 0.5, 10, 0.22), shell);
  torso.position.set(0, -0.5, 0);
  inner.add(torso);

  /* cabeça: casco traseiro + frente um pouco maior (linha de junção), tela e orelhas */
  const head = new THREE.Group();
  head.position.y = 0.36;
  inner.add(head);
  const back = new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.2, 1.0, 12, 0.36), shell);
  back.position.z = -0.27;
  back.scale.set(0.975, 0.97, 1);
  // linha de junção: anel escuro rente ao casco
  const seam = new THREE.Mesh(roundedPlate(1.5, 1.19, 0.34, 0.02, 0.005), seamMat);
  seam.position.z = 0.13;
  const front = new THREE.Mesh(new RoundedBoxGeometry(1.56, 1.25, 0.6, 12, 0.36), shell);
  front.position.z = 0.44;
  head.add(back, seam, front);
  // moldura rebaixada e a tela brilhante
  const rim = new THREE.Mesh(roundedPlate(1.24, 1.0, 0.3, 0.02, 0.04), bezel);
  rim.position.set(0, -0.03, 0.72);
  const glass = new THREE.Mesh(roundedPlate(1.12, 0.89, 0.27, 0.02, 0.06), screen);
  glass.position.set(0, -0.03, 0.74);
  head.add(rim, glass);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.44, 0.3, 6, 0.05), shellDark);
    ear.position.set(sx * 0.775, 0.02, -0.12);
    head.add(ear);
  }

  const eyes = new THREE.Group();
  eyes.position.set(0, -0.03, 0.83);
  const faceCanvas = document.createElement("canvas");
  faceCanvas.width = 512;
  faceCanvas.height = 384;
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, depthWrite: false, toneMapped: false, color: 0xffffff });
  const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.78), faceMat);
  eyes.add(facePlane);
  let faceNow: Face | null = null;
  const setFace = (f: Face) => {
    if (f === faceNow) return;
    faceNow = f;
    drawFace(faceCanvas, f);
    faceTex.needsUpdate = true;
  };
  setFace("neutro");
  head.add(eyes);
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 });
  const shine = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.035, 0.01, 2, 0.015), shineMat);
  shine.position.set(-0.1, 0.32, 0.825);
  head.add(shine);

  /* bracinhos curtos nas laterais do corpo */
  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.31, -0.36, 0.02);
    const nub = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.1, 8, 20), shell);
    nub.rotation.z = side * 0.9;
    nub.position.set(side * 0.06, -0.05, 0);
    arm.add(nub);
    inner.add(arm);
    return arm;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  const dispose = () => {
    pivot.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    [shell, shellDark, seamMat, screen, bezel, glow, glowDim, blue, lightBlue, faceMat, shineMat].forEach((m) => m.dispose());
    faceTex.dispose();
  };

  return { pivot, inner, head, eyes, armL, armR, orbMat, blue, lightBlue, glow, glowDim, spriteMat: faceMat, setFace, dispose };
}

/* ---------- base dourada em dois andares ---------- */
const BASE_TOP = -0.95;

/** Perfil de um disco com bordas arredondadas, girado em torno do eixo Y */
function roundedPuck(r: number, h: number, rad: number) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0), new THREE.Vector2(r - rad, 0)];
  for (let i = 1; i <= 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r - rad + Math.cos(a) * rad, rad + Math.sin(a) * rad));
  }
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r - rad + Math.cos(a) * rad, h - rad + Math.sin(a) * rad));
  }
  pts.push(new THREE.Vector2(0, h));
  return new THREE.LatheGeometry(pts, 96);
}

function buildBase() {
  const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xe2b56a, roughness: 0.22, metalness: 1, clearcoat: 0.6, clearcoatRoughness: 0.15 });
  const goldTop = new THREE.MeshPhysicalMaterial({ color: 0xf1d59a, roughness: 0.18, metalness: 1, clearcoat: 0.8 });
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
  // sem feixe nem brilho nesta base: ficam só para a troca de cor não quebrar
  const glowMat = new THREE.MeshStandardMaterial();
  const dotMat = new THREE.MeshStandardMaterial();
  const beamMat = new THREE.MeshBasicMaterial();

  const base = new THREE.Group();
  const lower = new THREE.Mesh(roundedPuck(1.55, 0.18, 0.07), goldMat);
  lower.position.y = BASE_TOP - 0.38;
  const lowerTop = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 0.01, 96), goldTop);
  lowerTop.position.y = BASE_TOP - 0.2;
  const upper = new THREE.Mesh(roundedPuck(1.05, 0.2, 0.07), goldMat);
  upper.position.y = BASE_TOP - 0.2;
  const upperTop = new THREE.Mesh(new THREE.CylinderGeometry(0.99, 0.99, 0.01, 96), goldTop);
  upperTop.position.y = BASE_TOP - 0.0;
  const dots = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.7, 64), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.14, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = BASE_TOP - 0.385;
  floor.scale.set(1, 1, 0.55);

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = BASE_TOP + 0.012;

  // cactozinho e pedrinha ao lado do robô
  const cactusMat = new THREE.MeshPhysicalMaterial({ color: 0x5fcf5a, roughness: 0.55, clearcoat: 0.3 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.8 });
  const cactus = new THREE.Group();
  cactus.position.set(0.7, BASE_TOP, 0.48);
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.17, 6, 16), cactusMat);
  trunk.position.y = 0.14;
  const armA = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.06, 6, 12), cactusMat);
  armA.position.set(-0.075, 0.17, 0);
  const armAb = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.03, 6, 12), cactusMat);
  armAb.rotation.z = Math.PI / 2;
  armAb.position.set(-0.05, 0.13, 0);
  const small = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.05, 6, 12), cactusMat);
  small.position.set(0.1, 0.06, 0.01);
  const rock = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), rockMat);
  rock.scale.set(1, 0.6, 0.9);
  rock.position.set(-0.16, 0.02, 0.02);
  cactus.add(trunk, armA, armAb, small, rock);

  base.add(floor, lower, lowerTop, upper, upperTop, dots, shadow, cactus);

  const dispose = () => {
    base.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    [goldMat, goldTop, glowMat, dotMat, beamMat, shadowMat, cactusMat, rockMat, floor.material as THREE.Material].forEach((m) => m.dispose());
  };

  return { base, dots, shadow, shadowMat, beamMat, glowMat, dotMat, dispose };
}

/* ---------- componente: canvas WebGL transparente ---------- */
export function Robot3D({ mode, tint = "default", christmas = false, width, height, onHeadTop, hover = false }: Robot3DProps) {
  const hoverRef = useRef(hover);
  hoverRef.current = hover;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef({ mode, start: performance.now() });
  const headTopRef = useRef(onHeadTop);
  headTopRef.current = onHeadTop;
  const [failed, setFailed] = useState(false);
  const tintRef = useRef(tint);
  tintRef.current = tint;

  useEffect(() => {
    const m = modeRef.current;
    if (m.mode !== mode) m.start = performance.now();
    m.mode = mode;
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    scene.add(new THREE.HemisphereLight(0xf4f6ff, 0x6a6660, 0.75));
    const key = new THREE.DirectionalLight(0xfff6ee, 1.7);
    key.position.set(2.5, 5, 6);
    const fill = new THREE.DirectionalLight(0xdfe6ff, 0.55);
    fill.position.set(-5, 1, 4);
    scene.add(fill);
    const rimPurple = new THREE.DirectionalLight(0xffffff, 1.4);
    rimPurple.position.set(-4, 2, -3);
    const rimGold = new THREE.DirectionalLight(0xffffff, 1.1);
    rimGold.position.set(4, 1.5, -3);
    scene.add(key, rimPurple, rimGold);

    // câmera levemente de cima, para ver o topo da base
    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 50);
    camera.position.set(0, 1.1, 6.5);
    camera.lookAt(0, -0.3, 0);

    const robot = buildRobot(christmas);
    const pedestal = buildBase();
    scene.add(robot.pivot, pedestal.base);

    // informa onde fica o topo da cabeça (para o balão de fala)
    camera.updateMatrixWorld();
    const top = new THREE.Vector3(0, 1.0, 0).project(camera);
    headTopRef.current?.(((1 - top.y) / 2) * height);

    const colors = Object.fromEntries(
      (Object.keys(PALETTES) as RobotTint[]).map((k) => {
        const p = PALETTES[k];
        const c = (n: number) => new THREE.Color(n);
        return [k, { main: c(p.main), light: c(p.light), glow: [c(p.glow[0]), c(p.glow[1])], dim: [c(p.dim[0]), c(p.dim[1])], orb: [c(p.orb[0]), c(p.orb[1])], dots: [c(p.dots[0]), c(p.dots[1])], beam: c(p.beam) }];
      })
    ) as Record<RobotTint, { main: THREE.Color; light: THREE.Color; glow: THREE.Color[]; dim: THREE.Color[]; orb: THREE.Color[]; dots: THREE.Color[]; beam: THREE.Color }>;

    /* Lola 3D (GLB): carregada sem travar a página, quando o navegador estiver livre.
       Enquanto não chega (ou se falhar), fica o robô desenhado em código. */
    let lola: {
      group: THREE.Group;
      mats: THREE.Material[];
      eyeMats: THREE.MeshBasicMaterial[];
      eyes: THREE.Object3D[];
      anchors: EyeAnchor[];
      eyeGeo: THREE.BufferGeometry;
      mixer: THREE.AnimationMixer;
      actions: Record<string, THREE.AnimationAction>;
      clip: string;
      born: number;
    } | null = null;
    let cancelled = false;
    const attach = () => {
      Promise.all([loadLola(), import("three/examples/jsm/utils/SkeletonUtils.js")])
        .then(([asset, { clone }]) => {
          if (cancelled) return;
          // clone com esqueleto próprio (cada montagem anima o seu)
          const model = clone(asset.scene);
          const mats: THREE.Material[] = [];
          model.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (!mesh.isMesh) return;
            const m = (mesh.material as THREE.MeshStandardMaterial).clone();
            m.envMapIntensity = 0.8;
            mesh.material = m;
            mesh.frustumCulled = false;
            mats.push(m);
          });
          // altura de ~2,05 sobre a base, centralizada
          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3());
          model.scale.setScalar(2.05 / Math.max(size.y, 1e-6));
          box.setFromObject(model);
          const center = box.getCenter(new THREE.Vector3());
          model.position.set(-center.x, -0.95 - box.min.y, -center.z);
          const group = new THREE.Group();
          group.add(model);
          robot.inner.children.forEach((c) => (c.visible = false));
          robot.inner.add(group);
          group.updateMatrixWorld(true);

          const mixer = new THREE.AnimationMixer(model);
          const actions: Record<string, THREE.AnimationAction> = {};
          for (const c of asset.animations) actions[c.name] = mixer.clipAction(c);
          actions.idle?.play();
          mixer.update(0);
          robot.pivot.updateMatrixWorld(true);

          // olhos roxos brilhantes: cada olho é "projetado" na superfície do visor (um raio de frente
          // acha o ponto exato e a curvatura) e preso ao osso da cabeça, para acompanhar as animações
          const eyeMats: THREE.MeshBasicMaterial[] = [];
          const eyes: THREE.Object3D[] = [];
          const anchors: EyeAnchor[] = [];
          const pillGeo = new THREE.CircleGeometry(EYE.r, 40);
          const head = model.getObjectByName("Head");
          const inner = robot.inner.matrixWorld;
          const hp = new THREE.Vector3();
          (head ?? model).getWorldPosition(hp);
          hp.applyMatrix4(inner.clone().invert());
          // ossos na pose atual, para o raio enxergar a malha animada
          model.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && (o as THREE.SkinnedMesh).skeleton.update());
          const ray = new THREE.Raycaster();
          const dir = new THREE.Vector3(0, 0, -1).transformDirection(inner);
          for (const sx of [-1, 1]) {
            const origin = new THREE.Vector3(hp.x + EYE.x + sx * EYE.gap, hp.y + EYE.up, 3).applyMatrix4(inner);
            ray.set(origin, dir);
            const hit = ray.intersectObject(model, true)[0];
            if (!hit) continue;
            const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : dir.clone().negate();
            if (n.dot(dir) > 0) n.negate();
            // desenhados por cima do vidro curvo do visor; somem quando ela vira de costas (ver frame)
            const core = new THREE.MeshBasicMaterial({ color: LOLA_EYES[tintRef.current], toneMapped: false, transparent: true, depthTest: false });
            const halo = new THREE.MeshBasicMaterial({ color: LOLA_EYES[tintRef.current], transparent: true, opacity: 0.35, depthWrite: false, depthTest: false, toneMapped: false });
            const eye = new THREE.Group();
            const pill = new THREE.Mesh(pillGeo, core);
            pill.scale.set(0.85, 1, 1);
            const glow = new THREE.Mesh(pillGeo, halo);
            glow.scale.set(1.55, 1.6, 1);
            eye.add(glow, pill);
            eye.position.copy(hit.point).addScaledVector(n, 0.01);
            // de frente para onde a cabeça olha (não pela curva, para os dois ficarem retos)
            eye.lookAt(eye.position.clone().sub(dir));
            pill.renderOrder = glow.renderOrder = 10;
            scene.add(eye); // em coordenadas de mundo por um instante
            (head ?? model).attach(eye);
            eyes.push(eye);
            // âncora: o ponto da malha do visor sob o olho (3 vértices + pesos), seguido a cada quadro
            const sm = hit.object as THREE.SkinnedMesh;
            if (sm.isSkinnedMesh && hit.face) {
              const idx: [number, number, number] = [hit.face.a, hit.face.b, hit.face.c];
              const [va, vb, vc] = idx.map((i) => sm.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(sm.matrixWorld));
              const bary = THREE.Triangle.getBarycoord(hit.point, va, vb, vc, new THREE.Vector3());
              if (bary) anchors.push({ mesh: sm, idx, bary, eye });
            }
            eyeMats.push(core, halo);
          }

          lola = { group, mats, eyeMats, eyes, anchors, eyeGeo: pillGeo, mixer, actions, clip: "idle", born: performance.now() };
        })
        .catch(() => undefined);
    };
    const hasIdle = typeof window.requestIdleCallback === "function";
    const idleId = hasIdle ? window.requestIdleCallback(attach, { timeout: 2500 }) : window.setTimeout(attach, 800);
    let hoverAmt = 0;

    let nextBlink = performance.now() + 2500;
    let last = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;
      const { mode: md, start } = modeRef.current;
      const p = Math.min((now - start) / GESTURE_MS[md], 1);
      const k = dt * 7;

      // giro (pirueta) e leve virada quando parado
      hoverAmt = approach(hoverAmt, hoverRef.current ? 1 : 0, dt * 6);
      // Lola 3D é alta: no lugar da cambalhota, dá um giro com pulinho (não sai do quadro)
      if (md === "spin" || (lola && md === "flip")) robot.pivot.rotation.y = easeInOut(p) * Math.PI * (md === "spin" ? 4 : 2);
      else if (lola && md === "idle") robot.pivot.rotation.y += dt * (0.25 + hoverAmt * 0.6);
      else robot.pivot.rotation.y = approach(robot.pivot.rotation.y % (Math.PI * 2), md === "idle" ? Math.sin(t * 0.5) * 0.15 : 0, k);

      // salto mortal para trás
      if (md === "flip" && !lola) robot.pivot.rotation.x = -easeInOut(p) * Math.PI * 2;
      else robot.pivot.rotation.x = approach(robot.pivot.rotation.x % (Math.PI * 2), 0, k);

      // inclinação lateral da dança
      robot.pivot.rotation.z = approach(robot.pivot.rotation.z, md === "dance" ? Math.sin(t * 6) * 0.2 : 0, k);

      // altura: pulo no salto, leve subida na pirueta
      let lift = 0;
      if (md === "flip") lift = Math.sin(Math.PI * p) * 0.95;
      if (md === "spin") lift = Math.sin(Math.PI * p) * (lola ? 0.2 : 0.3);
      if (lola) lift = 0; // o pulo vem da própria animação
      robot.pivot.position.y = 0.68 + lift;
      if (lola) {
        const g = Math.min(1, (now - lola.born) / 450);
        lola.group.scale.setScalar(0.85 + 0.15 * easeInOut(g));
        // animação: gesto atual; com o mouse em cima, pula
        let want = LOLA_CLIP[md];
        if (md === "idle" && hoverRef.current) want = "jump";
        if (!lola.actions[want]) want = "idle";
        if (want !== lola.clip && lola.actions[want]) {
          const prev = lola.actions[lola.clip];
          const next = lola.actions[want].reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(0.3).play();
          if (prev) prev.fadeOut(0.3);
          void next;
          lola.clip = want;
        }
        lola.mixer.update(dt);
        // olhos grudados no visor: reposiciona cada um no ponto da malha já animada
        if (lola.anchors.length) {
          robot.pivot.updateMatrixWorld(true);
          lola.anchors[0].mesh.skeleton.update();
          for (const a of lola.anchors) {
            _eyeP.set(0, 0, 0);
            a.idx.forEach((vi, j) => {
              a.mesh.getVertexPosition(vi, _eyeV).applyMatrix4(a.mesh.matrixWorld);
              _eyeP.addScaledVector(_eyeV, a.bary.getComponent(j));
            });
            _eyeN.set(0, 0, 1).transformDirection(a.eye.matrixWorld);
            _eyeP.addScaledVector(_eyeN, 0.01);
            a.eye.parent!.worldToLocal(a.eye.position.copy(_eyeP));
          }
        }
        // olhos: cor do assunto, pulsando, mais fortes com o mouse em cima
        const eye = new THREE.Color(LOLA_EYES[tintRef.current]);
        const pulse = 0.85 + Math.sin(t * 3) * 0.15 + hoverAmt * 0.3;
        // visível só quando o rosto está virado para a câmera
        lola.eyes.forEach((e, i) => {
          e.getWorldPosition(_eyeP);
          _eyeN.set(0, 0, 1).transformDirection(e.matrixWorld);
          const facing = _eyeN.dot(_toCam.copy(camera.position).sub(_eyeP).normalize());
          const vis = Math.min(1, Math.max(0, (facing - 0.62) / 0.2));
          const core = lola!.eyeMats[i * 2];
          const halo = lola!.eyeMats[i * 2 + 1];
          core.color.lerp(eye.clone().multiplyScalar(1.6 * pulse), Math.min(1, dt * 4));
          halo.color.lerp(eye, Math.min(1, dt * 4));
          core.opacity = vis;
          halo.opacity = (0.25 + 0.15 * pulse) * vis;
        });
        // piscar de vez em quando
        const blink = (t % 4.2) < 0.12 ? 0.15 : 1;
        for (const e of lola.eyes) e.scale.y = approach(e.scale.y, blink, Math.min(1, dt * 30));
      }

      // flutuação sobre a base
      const fast = md === "dance";
      robot.inner.position.y = lola ? -0.68 : -0.68 + Math.sin(t * (fast ? 12 : 2.2)) * (fast ? 0.04 : 0.06);

      // braços
      let zl = -0.25;
      let zr = 0.25;
      let xl = 0;
      let xr = 0;
      if (md === "wave") zr = 2.4 + Math.sin(t * 10) * 0.35;
      if (md === "spin") {
        zl = -1.2;
        zr = 1.2;
      }
      if (md === "flip") {
        zl = -2.6;
        zr = 2.6;
      }
      if (md === "dance") {
        zl = -1.4 - Math.sin(t * 6) * 0.9;
        zr = 1.4 - Math.sin(t * 6) * 0.9;
      }
      if (md === "nod" || md === "idle") {
        xl = Math.sin(t * 1.6) * 0.12;
        xr = -Math.sin(t * 1.6) * 0.12;
      }
      robot.armL.rotation.z = approach(robot.armL.rotation.z, zl, k);
      robot.armR.rotation.z = approach(robot.armR.rotation.z, zr, k);
      robot.armL.rotation.x = approach(robot.armL.rotation.x, xl, k);
      robot.armR.rotation.x = approach(robot.armR.rotation.x, xr, k);

      // cabeça: acena "sim", olha ao redor, balança no ritmo
      let hx = 0;
      let hy = 0;
      let hz = 0;
      if (md === "nod") hx = Math.sin(t * 9) * 0.22;
      if (md === "look") hy = Math.sin(t * 2.2) * 0.65;
      if (md === "idle" || md === "wave") {
        hy = Math.sin(t * 0.9) * 0.25;
        hz = Math.sin(t * 0.7) * 0.07;
      }
      if (md === "dance") hz = Math.sin(t * 6 + 0.6) * 0.15;
      robot.head.rotation.x = approach(robot.head.rotation.x, hx, k * 1.5);
      robot.head.rotation.y = approach(robot.head.rotation.y, hy, k);
      robot.head.rotation.z = approach(robot.head.rotation.z, hz, k);

      // piscar e pulsar
      let face = FACE_BY_MODE[md];
      if (md === "idle" && now > nextBlink) {
        const b = (now - nextBlink) / 150;
        if (b < 1) face = "piscando";
        else nextBlink = now + 2500 + Math.random() * 2500;
      }
      robot.setFace(face);
      robot.orbMat.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.6;

      // base: anel girando, brilho pulsando, sombra acompanha o pulo
      pedestal.dots.rotation.y = t * 0.6;
      pedestal.glowMat.emissiveIntensity = 1.6 + Math.sin(t * 2) * 0.6;
      pedestal.beamMat.opacity = 0.16 + Math.sin(t * 2) * 0.05;
      const s = 1 - lift * 0.45;
      pedestal.shadow.scale.set(s, s, s);
      pedestal.shadowMat.opacity = 0.45 * s;

      // cor: vai mudando suavemente para a paleta do assunto da fala
      const pal = colors[tintRef.current];
      const a = Math.min(1, dt * 4);
      robot.blue.color.lerp(pal.main, a);
      robot.lightBlue.color.lerp(pal.light, a);
      robot.glow.color.lerp(pal.glow[0], a);
      robot.glow.emissive.lerp(pal.glow[1], a);
      robot.glowDim.color.lerp(pal.dim[0], a);
      robot.glowDim.emissive.lerp(pal.dim[1], a);
      robot.spriteMat.color.copy(robot.glow.color);
      robot.orbMat.color.lerp(pal.orb[0], a);
      robot.orbMat.emissive.lerp(pal.orb[1], a);
      pedestal.glowMat.color.lerp(pal.glow[0], a);
      pedestal.glowMat.emissive.lerp(pal.glow[1], a);
      pedestal.dotMat.color.lerp(pal.dots[0], a);
      pedestal.dotMat.emissive.lerp(pal.dots[1], a);
      pedestal.beamMat.color.lerp(pal.beam, a);
      rimGold.color.lerp(pal.beam, a);

      renderer.render(scene, camera);
      // sempre anima: com "Reduzir movimento" o RobotStage só evita os gestos bruscos automáticos
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelled = true;
      if (hasIdle) window.cancelIdleCallback(idleId);
      else window.clearTimeout(idleId);
      // geometria e texturas do GLB são compartilhadas entre montagens: tira o modelo antes de
      // liberar o robô, e só os materiais clonados são descartados
      const l = lola as { group: THREE.Group; mats: THREE.Material[]; eyeMats: THREE.Material[]; eyeGeo: THREE.BufferGeometry; mixer: THREE.AnimationMixer } | null;
      if (l) {
        l.mixer.stopAllAction();
        robot.inner.remove(l.group);
        l.mats.forEach((m) => m.dispose());
        l.eyeMats.forEach((m) => m.dispose());
        l.eyeGeo.dispose();
      }
      cancelAnimationFrame(raf);
      robot.dispose();
      pedestal.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [width, height, christmas]);

  if (failed) {
    return (
      <div className="grid h-full w-full place-items-center text-center text-xs text-violet-300/70">
        WebGL indisponível
      </div>
    );
  }
  return <canvas ref={canvasRef} style={{ width, height }} className="block" />;
}
