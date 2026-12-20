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
  default: { main: 0xa8d81c, light: 0xe4f7a6, glow: [0xdaff6e, 0xb8ff2e], dim: [0xc8f060, 0x9fe020], orb: [0xe2ff8a, 0xb8ff2e], dots: [0xe6ff9a, 0xc8ff3a], beam: 0xd6f35b },
  stefanini: { main: 0x3b6cf6, light: 0xc9d7ff, glow: [0xa9c1ff, 0x4b7bff], dim: [0x8aa6f8, 0x3563e8], orb: [0xc2d3ff, 0x4b7bff], dots: [0xc9d7ff, 0x5b85ff], beam: 0x6b93ff },
  shark: { main: 0x7c4ddb, light: 0xe0d4ff, glow: [0xcdb6ff, 0x9b6bff], dim: [0xb197f5, 0x7c4ddb], orb: [0xdccbff, 0x9b6bff], dots: [0xe0d4ff, 0xa07cff], beam: 0xa98bf5 },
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
  /** mouse em cima do robô (Home) */
  hover?: boolean;
}

const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const approach = (cur: number, target: number, k: number) => cur + (target - cur) * Math.min(1, k);

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/* ---------- modelagem do robô com primitivas ---------- */
function buildRobot(christmas: boolean) {
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf4f6fb, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 });
  const blue = new THREE.MeshPhysicalMaterial({ color: 0xa8d81c, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.15 });
  const lightBlue = new THREE.MeshPhysicalMaterial({ color: 0xe4f7a6, roughness: 0.3, clearcoat: 0.9 });
  const screenMat = new THREE.MeshPhysicalMaterial({ color: 0x06080e, roughness: 0.1, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xdaff6e, emissive: 0xb8ff2e, emissiveIntensity: 1.8 });
  const glowDim = new THREE.MeshStandardMaterial({ color: 0xc8f060, emissive: 0x9fe020, emissiveIntensity: 1.1 });
  const orbMat = new THREE.MeshStandardMaterial({ color: 0xe2ff8a, emissive: 0xb8ff2e, emissiveIntensity: 1.6, roughness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 });

  const pivot = new THREE.Group(); // centro de rotação (piruetas e saltos)
  pivot.position.y = 0.68;
  const inner = new THREE.Group();
  inner.position.y = -0.68;
  pivot.add(inner);

  /* corpo em forma de ovo: base branca, gola azul */
  const eggGeo = new THREE.SphereGeometry(0.62, 64, 48);
  const egg = new THREE.Mesh(eggGeo, white);
  egg.scale.set(1, 1.15, 0.95);
  inner.add(egg);
  const collar = new THREE.Mesh(new THREE.SphereGeometry(0.635, 64, 32, 0, Math.PI * 2, 0, 1.25), blue);
  collar.scale.set(1, 1.15, 0.95);
  inner.add(collar);
  const tongue = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.25, 8, 24), blue);
  tongue.position.set(0, 0.04, 0.55);
  tongue.scale.set(1, 1, 0.5);
  tongue.rotation.x = -0.12;
  inner.add(tongue);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 16, 48), lightBlue);
  ring.position.set(0, 0.36, 0.5);
  ring.rotation.x = -0.35;
  inner.add(ring);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 32, 24), orbMat);
  orb.position.set(0, 0.36, 0.49);
  inner.add(orb);

  /* pescoço */
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.2, 32), dark);
  neck.position.y = 0.8;
  inner.add(neck);

  /* cabeça */
  const head = new THREE.Group();
  head.position.y = 1.32;
  inner.add(head);
  head.add(new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.08, 1.0, 8, 0.3), white));

  const screen = new THREE.Mesh(
    new THREE.ExtrudeGeometry(roundedRect(1.16, 0.74, 0.24), {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 4,
      curveSegments: 24,
    }),
    screenMat
  );
  screen.position.z = 0.45;
  head.add(screen);

  // olhos felizes em arco
  const eyes = new THREE.Group();
  eyes.position.z = 0.535;
  const eyeGeo = new THREE.TorusGeometry(0.13, 0.032, 16, 40, Math.PI);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, glow);
    eye.position.set(sx * 0.24, -0.06, 0);
    eyes.add(eye);
  }
  head.add(eyes);

  // cantoneiras da tela
  const hBar = new THREE.BoxGeometry(0.09, 0.018, 0.01);
  const vBar = new THREE.BoxGeometry(0.018, 0.09, 0.01);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const h = new THREE.Mesh(hBar, glowDim);
      h.position.set(sx * 0.405, sy * 0.25, 0.535);
      const v = new THREE.Mesh(vBar, glowDim);
      v.position.set(sx * 0.441, sy * 0.214, 0.535);
      head.add(h, v);
    }
  }

  // fones laterais + antenas
  for (const sx of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 40), blue);
    pod.rotation.z = Math.PI / 2;
    pod.position.x = sx * 0.77;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 40), lightBlue);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = sx * 0.86;
    const antenna = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 24), blue);
    antenna.scale.set(0.75, 2.6, 0.75);
    antenna.position.set(sx * 0.86, 0.5, 0.02);
    antenna.rotation.z = -sx * 0.45;
    head.add(pod, cap, antenna);
  }

  /* gorro de Papai Noel (temporada de Natal) */
  const hatMats: THREE.Material[] = [];
  if (christmas) {
    const red = new THREE.MeshStandardMaterial({ color: 0xa50d14, roughness: 0.75, envMapIntensity: 0.35 });
    const fur = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    hatMats.push(red, fur);
    const hat = new THREE.Group();
    hat.position.set(0.02, 0.55, 0);
    hat.rotation.z = -0.16;
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.12, 20, 64), fur);
    brim.rotation.x = Math.PI / 2;
    brim.scale.set(1, 0.74, 1);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.5, 0.5, 48), red);
    body.scale.z = 0.74;
    body.position.y = 0.3;
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 16), red);
    joint.scale.z = 0.74;
    joint.position.y = 0.55;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 40), red);
    tip.rotation.z = -1.3;
    tip.position.set(0.24, 0.62, 0);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.12, 32, 20), fur);
    pom.position.set(0.49, 0.68, 0);
    hat.add(brim, body, joint, tip, pom);
    head.add(hat);
  }

  /* braços flutuantes */
  const makeArm = (side: 1 | -1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.7, 0.42, 0.05);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), blue);
    shoulder.scale.set(1, 0.85, 1);
    shoulder.position.x = side * 0.08;
    const fore = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 24), white);
    fore.scale.set(1, 2.3, 1);
    fore.position.set(side * 0.12, -0.36, 0);
    arm.add(shoulder, fore);
    inner.add(arm);
    return arm;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  const dispose = () => {
    pivot.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    [white, blue, lightBlue, screenMat, glow, glowDim, orbMat, dark, ...hatMats].forEach((m) => m.dispose());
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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef({ mode, start: performance.now() });
  const headTopRef = useRef(onHeadTop);
  headTopRef.current = onHeadTop;
  const [failed, setFailed] = useState(false);
  const tintRef = useRef(tint);
  tintRef.current = tint;
  const hoverRef = useRef(hover);
  hoverRef.current = hover;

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
    const rimGold = new THREE.DirectionalLight(0xd6f35b, 1.4);
    rimGold.position.set(4, 1.5, -3);
    scene.add(key, rimPurple, rimGold);

    // câmera levemente de cima, para ver o topo da base
    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 50);
    camera.position.set(0, 2.2, 9.6);
    camera.lookAt(0, 0.38, 0);

    const robot = buildRobot(christmas);
    const pedestal = buildBase();
    scene.add(robot.pivot, pedestal.base);

    // informa onde fica o topo da cabeça (para o balão de fala)
    camera.updateMatrixWorld();
    const top = new THREE.Vector3(0, christmas ? 2.8 : 2.15, 0).project(camera);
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
      else robot.pivot.rotation.y = approach(robot.pivot.rotation.y % (Math.PI * 2), md === "idle" ? (hoverRef.current ? Math.sin(t * 2.2) * 0.35 : Math.sin(t * 0.5) * 0.15) : 0, k);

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
