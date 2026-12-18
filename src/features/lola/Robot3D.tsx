import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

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
  default: { main: 0xe8b9aa, light: 0xffffff, glow: [0xffd0cc, 0xff6b6b], dim: [0xff6b6b, 0xff6b6b], orb: [0xffd0cc, 0xff6b6b], dots: [0xe6ff9a, 0xc8ff3a], beam: 0xffffff },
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
}

const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const approach = (cur: number, target: number, k: number) => cur + (target - cur) * Math.min(1, k);


/* ---------- textura de malha (moletom) feita em canvas: nervuras verticais suaves ---------- */
function knitTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 4) {
    const lg = g.createLinearGradient(x, 0, x + 4, 0);
    lg.addColorStop(0, "#5c5c5c");
    lg.addColorStop(0.5, "#a8a8a8");
    lg.addColorStop(1, "#5c5c5c");
    g.fillStyle = lg;
    g.fillRect(x, 0, 4, 128);
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},0.08)`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 1, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(10, 6);
  return t;
}

/** sino (corpo do moletom): perfil girado em torno de Y */
function bell(points: [number, number][], seg = 64) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}

/* ---------- robô de capuz: moletom cinza, visor preto, olhos rosados, tênis ---------- */
function buildRobot(_christmas: boolean) {
  const knit = knitTexture();
  const hoodie = new THREE.MeshStandardMaterial({ color: 0x55575c, roughness: 0.97, bumpMap: knit, bumpScale: 1.6, envMapIntensity: 0.3 });
  const hoodieIn = new THREE.MeshStandardMaterial({ color: 0x3a3b3f, roughness: 1, side: THREE.BackSide, bumpMap: knit, bumpScale: 1 });
  const visor = new THREE.MeshPhysicalMaterial({ color: 0x0d0e11, roughness: 0.22, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
  const blackMetal = new THREE.MeshPhysicalMaterial({ color: 0x141518, roughness: 0.3, metalness: 0.75, clearcoat: 0.6 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x1d1e22, roughness: 0.85 });
  const sole = new THREE.MeshPhysicalMaterial({ color: 0xf6f3f0, roughness: 0.45, clearcoat: 0.4 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0xf2c9bd, roughness: 0.7 });
  const cord = new THREE.MeshStandardMaterial({ color: 0xe8b9aa, roughness: 0.6 });
  // olhos: o tom muda com o assunto (a paleta controla estes três)
  const glow = new THREE.MeshStandardMaterial({ color: 0xffd0cc, emissive: 0xff6b6b, emissiveIntensity: 2.2, roughness: 0.3 });
  const glowDim = new THREE.MeshStandardMaterial({ color: 0xff6b6b, emissive: 0xff6b6b, emissiveIntensity: 0.8, transparent: true, opacity: 0.28, depthWrite: false });
  const orbMat = glow;
  // mantidos para a troca de cor (cordão e solado de leve)
  const blue = cord;
  const lightBlue = new THREE.MeshStandardMaterial({ color: 0xffffff });

  const pivot = new THREE.Group();
  pivot.position.y = 0.68;
  const inner = new THREE.Group();
  inner.position.y = -0.68;
  pivot.add(inner);

  /* tênis */
  for (const sx of [-1, 1]) {
    const foot = new THREE.Group();
    foot.position.set(sx * 0.27, -0.9, 0.08);
    foot.rotation.y = sx * 0.12;
    const s = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.1, 0.62, 4, 0.05), sole);
    s.position.y = -0.0;
    const up = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), shoe);
    up.scale.set(0.92, 0.7, 1.45);
    up.position.set(0, 0.05, 0.02);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.02), visor);
    tip.position.set(sx * 0.15, 0.02, 0.18);
    foot.add(s, up, tip);
    inner.add(foot);
  }

  /* calça preta com barra cinza dobrada */
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.42, 32), pants);
    leg.position.set(sx * 0.25, -0.6, 0.02);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.24, 0.12, 32), hoodie);
    cuff.position.set(sx * 0.25, -0.78, 0.02);
    inner.add(leg, cuff);
  }

  /* moletom: corpo em sino, barra canelada, bolso canguru */
  const body = new THREE.Mesh(
    bell([
      [0.0, -0.44],
      [0.6, -0.44],
      [0.64, -0.34],
      [0.66, -0.1],
      [0.62, 0.15],
      [0.52, 0.32],
      [0.3, 0.42],
      [0.0, 0.44],
    ]),
    hoodie
  );
  body.scale.z = 0.82;
  inner.add(body);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 16, 64), hoodie);
  hem.rotation.x = Math.PI / 2;
  hem.scale.y = 0.82;
  hem.position.y = -0.42;
  inner.add(hem);
  const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.3, 0.08, 4, 0.04), hoodie);
  pocket.position.set(0, -0.2, 0.5);
  pocket.rotation.x = -0.12;
  inner.add(pocket);

  /* cordões do capuz */
  for (const sx of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.42, 8), cord);
    c.position.set(sx * 0.1, 0.18, 0.47);
    c.rotation.z = sx * 0.05;
    c.rotation.x = -0.25;
    const end = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 8), sole);
    end.position.set(sx * 0.11, -0.04, 0.52);
    inner.add(c, end);
  }

  /* cabeça: capuz + visor preto + olhos em pílula */
  const head = new THREE.Group();
  head.position.y = 1.02;
  head.scale.setScalar(1.12);
  inner.add(head);
  const OPEN = 1.05; // abertura do capuz na frente (rad)
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.74, 64, 48, Math.PI / 2 + OPEN, Math.PI * 2 - OPEN * 2, 0, 2.35), hoodie);
  hood.scale.set(1.02, 1, 1.02);
  const hoodInside = new THREE.Mesh(new THREE.SphereGeometry(0.72, 64, 48, Math.PI / 2 + OPEN, Math.PI * 2 - OPEN * 2, 0, 2.35), hoodieIn);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.055, 16, 64), hoodie);
  rim.position.set(0, -0.03, 0.42);
  rim.scale.set(1, 1.05, 1);
  head.add(hood, hoodInside, rim);
  const face = new THREE.Mesh(new RoundedBoxGeometry(1.08, 0.86, 0.9, 10, 0.38), visor);
  face.position.set(0, -0.06, 0.1);
  head.add(face);
  const eyes = new THREE.Group();
  eyes.position.set(0, -0.02, 0.56);
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.12, 8, 16), glow);
    e.position.x = sx * 0.21;
    e.scale.z = 0.4;
    const halo = new THREE.Mesh(new THREE.CircleGeometry(0.13, 32), glowDim);
    halo.scale.y = 1.5;
    halo.position.set(sx * 0.21, 0, -0.01);
    eyes.add(halo, e);
  }
  head.add(eyes);

  /* colarinho entre capuz e corpo */
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.11, 16, 48), hoodie);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.46;
  inner.add(collar);

  /* braços: manga larga + punho + mão robótica preta */
  const makeArm = (side: 1 | -1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.56, 0.3, 0.02);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 10, 24), hoodie);
    sleeve.position.set(side * 0.06, -0.3, 0);
    sleeve.rotation.z = side * 0.18;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.1, 24), hoodie);
    cuff.position.set(side * 0.13, -0.62, 0.02);
    cuff.rotation.z = side * 0.18;
    const hand = new THREE.Group();
    hand.position.set(side * 0.15, -0.74, 0.04);
    const palm = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.13, 0.1, 3, 0.03), blackMetal);
    hand.add(palm);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.09, 4, 8), blackMetal);
      f.position.set((i - 1.5) * 0.04, -0.11, 0.01);
      f.rotation.x = 0.25;
      hand.add(f);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.07, 4, 8), blackMetal);
    thumb.position.set(-side * 0.09, -0.04, 0.04);
    thumb.rotation.z = -side * 0.7;
    hand.add(thumb);
    arm.add(sleeve, cuff, hand);
    inner.add(arm);
    return arm;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  const dispose = () => {
    pivot.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    [hoodie, hoodieIn, visor, blackMetal, pants, sole, shoe, cord, glow, glowDim, lightBlue].forEach((m) => m.dispose());
    knit.dispose();
  };

  return { pivot, inner, head, eyes, armL, armR, orbMat, blue, lightBlue, glow, glowDim, dispose };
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

  base.add(floor, lower, lowerTop, upper, upperTop, dots, shadow);

  const dispose = () => {
    base.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    [goldMat, goldTop, glowMat, dotMat, beamMat, shadowMat, floor.material as THREE.Material].forEach((m) => m.dispose());
  };

  return { base, dots, shadow, shadowMat, beamMat, glowMat, dotMat, dispose };
}

/* ---------- componente: canvas WebGL transparente ---------- */
export function Robot3D({ mode, tint = "default", christmas = false, width, height, onHeadTop }: Robot3DProps) {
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

    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a80, 0.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(3, 5, 6);
    const rimPurple = new THREE.DirectionalLight(0xffffff, 1.4);
    rimPurple.position.set(-4, 2, -3);
    const rimGold = new THREE.DirectionalLight(0xffffff, 1.1);
    rimGold.position.set(4, 1.5, -3);
    scene.add(key, rimPurple, rimGold);

    // câmera levemente de cima, para ver o topo da base
    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 50);
    camera.position.set(0, 1.6, 8.4);
    camera.lookAt(0, 0.25, 0);

    const robot = buildRobot(christmas);
    const pedestal = buildBase();
    scene.add(robot.pivot, pedestal.base);

    // informa onde fica o topo da cabeça (para o balão de fala)
    camera.updateMatrixWorld();
    const top = new THREE.Vector3(0, 1.75, 0).project(camera);
    headTopRef.current?.(((1 - top.y) / 2) * height);

    const colors = Object.fromEntries(
      (Object.keys(PALETTES) as RobotTint[]).map((k) => {
        const p = PALETTES[k];
        const c = (n: number) => new THREE.Color(n);
        return [k, { main: c(p.main), light: c(p.light), glow: [c(p.glow[0]), c(p.glow[1])], dim: [c(p.dim[0]), c(p.dim[1])], orb: [c(p.orb[0]), c(p.orb[1])], dots: [c(p.dots[0]), c(p.dots[1])], beam: c(p.beam) }];
      })
    ) as Record<RobotTint, { main: THREE.Color; light: THREE.Color; glow: THREE.Color[]; dim: THREE.Color[]; orb: THREE.Color[]; dots: THREE.Color[]; beam: THREE.Color }>;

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
      if (md === "spin") robot.pivot.rotation.y = easeInOut(p) * Math.PI * 4;
      else robot.pivot.rotation.y = approach(robot.pivot.rotation.y % (Math.PI * 2), md === "idle" ? Math.sin(t * 0.5) * 0.15 : 0, k);

      // salto mortal para trás
      if (md === "flip") robot.pivot.rotation.x = -easeInOut(p) * Math.PI * 2;
      else robot.pivot.rotation.x = approach(robot.pivot.rotation.x % (Math.PI * 2), 0, k);

      // inclinação lateral da dança
      robot.pivot.rotation.z = approach(robot.pivot.rotation.z, md === "dance" ? Math.sin(t * 6) * 0.2 : 0, k);

      // altura: pulo no salto, leve subida na pirueta
      let lift = 0;
      if (md === "flip") lift = Math.sin(Math.PI * p) * 0.95;
      if (md === "spin") lift = Math.sin(Math.PI * p) * 0.3;
      robot.pivot.position.y = 0.68 + lift;

      // flutuação sobre a base
      const fast = md === "dance";
      robot.inner.position.y = -0.68 + Math.sin(t * (fast ? 12 : 2.2)) * (fast ? 0.04 : 0.06);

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
      if (now > nextBlink) {
        const b = (now - nextBlink) / 140;
        robot.eyes.scale.y = b < 1 ? 1 - Math.sin(b * Math.PI) * 0.9 : 1;
        if (b >= 1) nextBlink = now + 2500 + Math.random() * 2500;
      }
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
