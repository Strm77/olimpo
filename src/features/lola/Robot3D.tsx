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
  default: { main: 0xf6c7ce, light: 0xffffff, glow: [0xffbcc6, 0xff6b6b], dim: [0xff6b6b, 0xff6b6b], orb: [0xffd0cc, 0xff6b6b], dots: [0xe6ff9a, 0xc8ff3a], beam: 0xffffff },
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


/* ---------- texturas feitas em canvas ---------- */
/** malha do moletom: nervuras finas + fiapos; `ribs` = número de nervuras na largura */
function knitTexture(ribs: number, repeat: [number, number]) {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d")!;
  g.fillStyle = "#7a7a7a";
  g.fillRect(0, 0, S, S);
  const w = S / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * w;
    const lg = g.createLinearGradient(x, 0, x + w, 0);
    lg.addColorStop(0, "#3e3e3e");
    lg.addColorStop(0.5, "#c4c4c4");
    lg.addColorStop(1, "#3e3e3e");
    g.fillStyle = lg;
    g.fillRect(x, 0, w, S);
    // pontos de tricô (pequenos "v" empilhados)
    for (let y = 0; y < S; y += w * 0.9) {
      g.fillStyle = "rgba(0,0,0,0.18)";
      g.fillRect(x + w * 0.45, y, w * 0.1, w * 0.45);
    }
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},${0.05 + Math.random() * 0.07})`;
    g.fillRect(Math.random() * S, Math.random() * S, 1, 1 + Math.random() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  return t;
}

/** sino (corpo do moletom): perfil girado em torno de Y */
function bell(points: [number, number][], seg = 96) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}

/** contorno arredondado ("superelipse") da abertura do capuz */
const superX = (t: number, a: number, n: number) => a * Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), 2 / n);
const superY = (t: number, b: number, n: number) => b * Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), 2 / n);

/**
 * Capuz: casca esférica levemente caída nas laterais e com bico atrás, com a frente
 * recortada no formato do rosto. Devolve também a curva da borda (para o debrum grosso).
 */
function hoodGeometry(R: number, a: number, b: number, n: number, cy: number) {
  const sphere = new THREE.SphereGeometry(R, 96, 72).toNonIndexed();
  const pos = sphere.getAttribute("position");
  const v = new THREE.Vector3();
  // deformação: cai sobre os ombros, fica mais larga embaixo e faz um bico suave atrás
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const down = Math.max(0, -v.y / R);
    v.x *= 1 + down * 0.16;
    v.z *= 1 + down * 0.1;
    if (v.y > 0) v.y += Math.pow(Math.max(0, (v.y / R) * 0.85 - v.z / R * 0.5), 3) * 0.16;
    // pequenas ondulações de tecido
    v.addScaledVector(v.clone().normalize(), Math.sin(v.x * 9 + v.y * 5) * 0.006 + Math.sin(v.y * 13) * 0.004);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  // recorta os triângulos da frente que caem dentro da abertura
  const inside = (x: number, y: number, z: number) => z > 0.05 && Math.pow(Math.abs(x) / a, n) + Math.pow(Math.abs(y - cy) / b, n) < 1;
  const keep: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    let cut = 0;
    for (let k = 0; k < 3; k++) if (inside(pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k))) cut++;
    if (cut < 2) keep.push(i, i + 1, i + 2);
  }
  const out = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv"] as const) {
    const src = sphere.getAttribute(name);
    const arr = new Float32Array(keep.length * src.itemSize);
    keep.forEach((idx, j) => {
      for (let c = 0; c < src.itemSize; c++) arr[j * src.itemSize + c] = src.array[idx * src.itemSize + c];
    });
    out.setAttribute(name, new THREE.BufferAttribute(arr, src.itemSize));
  }
  out.computeVertexNormals();
  sphere.dispose();
  // borda: segue a abertura, colada na superfície
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 96; i++) {
    const t = (i / 96) * Math.PI * 2;
    const x = superX(t, a * 0.97, n);
    const y = superY(t, b * 0.97, n) + cy;
    const z = Math.sqrt(Math.max(0.0001, R * R - x * x - y * y)) * 0.98;
    pts.push(new THREE.Vector3(x, y, z));
  }
  return { geo: out, rim: new THREE.CatmullRomCurve3(pts, true, "centripetal") };
}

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
    if (f === "neutro") [L, Rx].forEach((x) => pill(x, cy, 48, 120));
    else if (f === "piscando") [L, Rx].forEach((x) => pill(x, cy + 10, 60, 16));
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

/* ---------- robô de capuz: moletom cinza, visor preto, olhos rosados, tênis ---------- */
function buildRobot(_christmas: boolean) {
  const knit = knitTexture(48, [6, 5]);
  const rib = knitTexture(32, [10, 1]);
  const fabric = (color: number, map: THREE.Texture, bump = 2.2, sheenAmt = 0.45) =>
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.95, bumpMap: map, bumpScale: bump, sheen: sheenAmt, sheenRoughness: 0.7, sheenColor: new THREE.Color(0x9a9aa0), envMapIntensity: 0.25 });
  const hoodie = fabric(0x7c7c82, knit);
  const ribMat = fabric(0x707076, rib, 3);
  const hoodieIn = new THREE.MeshStandardMaterial({ color: 0x2a2b2f, roughness: 1, side: THREE.BackSide });
  const visor = new THREE.MeshPhysicalMaterial({ color: 0x0e0f13, roughness: 0.3, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.18, envMapIntensity: 0.55 });
  const visorEdge = new THREE.MeshPhysicalMaterial({ color: 0x1a1b1f, roughness: 0.4, metalness: 0.6 });
  const blackMetal = new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: 0.28, metalness: 0.8, clearcoat: 0.7 });
  const joint = new THREE.MeshPhysicalMaterial({ color: 0x2b2c31, roughness: 0.35, metalness: 0.9 });
  const pants = fabric(0x1a1b1f, knit, 1.2, 0.08);
  const sole = new THREE.MeshPhysicalMaterial({ color: 0xf3f3f4, roughness: 0.55, clearcoat: 0.2, envMapIntensity: 0.5 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0xf0b8c2, roughness: 0.7, envMapIntensity: 0.4 });
  const cord = new THREE.MeshStandardMaterial({ color: 0xf6c7ce, roughness: 0.65 });
  const tipMat = new THREE.MeshPhysicalMaterial({ color: 0x111215, roughness: 0.3, metalness: 0.6 });
  // olhos: o tom muda com o assunto (a paleta controla estes três)
  const glow = new THREE.MeshStandardMaterial({ color: 0xffe1dc, emissive: 0xff7a72, emissiveIntensity: 2.4, roughness: 0.25 });
  const glowDim = new THREE.MeshStandardMaterial({ color: 0xff6b6b, emissive: 0xff6b6b });
  const orbMat = glow;
  const blue = cord; // cordão acompanha a cor do assunto, de leve
  const lightBlue = new THREE.MeshStandardMaterial({ color: 0xffffff });

  const pivot = new THREE.Group();
  pivot.position.y = 0.68;
  const inner = new THREE.Group();
  inner.position.y = -0.68;
  pivot.add(inner);

  /* tênis robustos: solado branco alto, cabedal rosa-claro, biqueira arredondada */
  for (const sx of [-1, 1]) {
    const foot = new THREE.Group();
    foot.position.set(sx * 0.22, -0.905, 0.1);
    foot.scale.setScalar(0.88);
    foot.rotation.y = sx * 0.1;
    const s = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.11, 0.66, 6, 0.05), sole);
    const s2 = new THREE.Mesh(new RoundedBoxGeometry(0.41, 0.03, 0.67, 4, 0.015), new THREE.MeshStandardMaterial({ color: 0xd7d7db, roughness: 0.85 }));
    s2.position.y = -0.03;
    const up = new THREE.Mesh(new THREE.SphereGeometry(0.21, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), shoe);
    up.scale.set(0.92, 0.78, 1.42);
    up.position.set(0, 0.05, 0.01);
    const tongue = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.08, 0.18, 3, 0.03), sole);
    tongue.position.set(0, 0.17, -0.02);
    const tab = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.03, 0.02, 2, 0.008), visorEdge);
    tab.position.set(sx * 0.17, 0.02, 0.2);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), sole);
    toe.scale.set(1.15, 0.7, 0.9);
    toe.position.set(0, 0.05, 0.17);
    foot.add(s, s2, up, toe, tongue, tab);
    inner.add(foot);
  }

  /* calça larga preta com barra cinza dobrada (canelada) */
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.19, 0.42, 40), pants);
    leg.position.set(sx * 0.2, -0.6, 0.03);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.055, 18, 48), ribMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(sx * 0.2, -0.78, 0.03);
    const cuff2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 40), ribMat);
    cuff2.position.set(sx * 0.2, -0.74, 0.03);
    inner.add(leg, cuff, cuff2);
  }

  /* moletom oversized: corpo em sino com ombros caídos */
  const body = new THREE.Mesh(
    bell([
      [0.0, -0.44],
      [0.5, -0.44],
      [0.545, -0.36],
      [0.56, -0.12],
      [0.55, 0.1],
      [0.5, 0.26],
      [0.36, 0.38],
      [0.18, 0.44],
      [0.0, 0.45],
    ]),
    hoodie
  );
  body.scale.z = 0.72;
  inner.add(body);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.065, 20, 96), ribMat);
  hem.rotation.x = Math.PI / 2;
  hem.scale.y = 0.72;
  hem.position.y = -0.43;
  inner.add(hem);
  // bolso canguru com as duas aberturas laterais
  const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.3, 0.07, 5, 0.035), hoodie);
  pocket.position.set(0, -0.2, 0.395);
  pocket.rotation.x = -0.1;
  inner.add(pocket);
  for (const sx of [-1, 1]) {
    const slit = new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.26, 0.02, 2, 0.01), hoodieIn);
    slit.material = new THREE.MeshStandardMaterial({ color: 0x3c3d42, roughness: 1 });
    slit.position.set(sx * 0.26, -0.19, 0.432);
    slit.rotation.set(-0.1, 0, sx * 0.35);
    inner.add(slit);
  }
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.555, 0.008, 6, 96, Math.PI), new THREE.MeshStandardMaterial({ color: 0x55575c, roughness: 1 }));
  seam.rotation.set(Math.PI / 2, 0, Math.PI);
  seam.scale.y = 0.72;
  seam.position.y = 0.12;
  inner.add(seam);

  /* cordões do capuz com ponteiras */
  for (const sx of [-1, 1]) {
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.11, 0.46, 0.3),
      new THREE.Vector3(sx * 0.105, 0.3, 0.37),
      new THREE.Vector3(sx * 0.115, 0.08, 0.41),
      new THREE.Vector3(sx * 0.125, -0.02, 0.42),
    ]);
    const c = new THREE.Mesh(new THREE.TubeGeometry(path, 24, 0.014, 8, false), cord);
    const end = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.06, 12), tipMat);
    end.position.set(sx * 0.125, -0.05, 0.42);
    inner.add(c, end);
  }

  /* gola */
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.1, 20, 64), hoodie);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.46;
  inner.add(collar);

  /* cabeça: capuz macio + debrum grosso + visor recuado + olhos em pílula */
  const head = new THREE.Group();
  head.position.y = 0.9;
  head.scale.setScalar(0.9);
  inner.add(head);
  const R = 0.76;
  const A = 0.53;
  const B = 0.45;
  const N = 3.2;
  const CY = -0.04;
  const { geo: hoodGeo, rim } = hoodGeometry(R, A, B, N, CY);
  const hood = new THREE.Mesh(hoodGeo, hoodie);
  const hoodInside = new THREE.Mesh(hoodGeo, hoodieIn);
  hoodInside.scale.setScalar(0.985);
  const rimMesh = new THREE.Mesh(new THREE.TubeGeometry(rim, 160, 0.085, 20, true), ribMat);
  head.add(hood, hoodInside, rimMesh);
  // sombra dentro do capuz, atrás do visor
  const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.6, 40, 30), new THREE.MeshBasicMaterial({ color: 0x050506 }));
  cavity.scale.set(1, 0.9, 0.7);
  cavity.position.set(0, CY, 0.05);
  head.add(cavity);
  // visor: "tela" larga e arredondada, levemente curva, com aro escuro
  const face = new THREE.Mesh(new RoundedBoxGeometry(1.04, 0.86, 0.62, 12, 0.3), visor);
  face.position.set(0, CY - 0.02, 0.3);
  const faceEdge = new THREE.Mesh(new RoundedBoxGeometry(1.07, 0.89, 0.56, 10, 0.3), visorEdge);
  faceEdge.position.set(0, CY - 0.02, 0.26);
  head.add(faceEdge, face);
  const eyes = new THREE.Group();
  eyes.position.set(0, CY - 0.01, 0.615);
  const faceCanvas = document.createElement("canvas");
  faceCanvas.width = 512;
  faceCanvas.height = 384;
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, depthWrite: false, toneMapped: false, color: 0xffb9c2 });
  const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.645), faceMat);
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
  // reflexo curvo no visor
  const shine = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.012, 8, 48, 1.1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })
  );
  shine.position.set(-0.04, CY + 0.02, 0.6);
  shine.rotation.z = 1.75;
  head.add(shine);

  /* braços: ombro caído, manga larga, punho canelado e mão robótica */
  const makeArm = (side: 1 | -1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.47, 0.26, 0.02);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.2, 40, 30), hoodie);
    shoulder.scale.set(1, 0.9, 0.9);
    const sleeve = new THREE.Mesh(
      bell(
        [
          [0.0, 0.02],
          [0.19, 0.0],
          [0.195, -0.2],
          [0.175, -0.42],
          [0.155, -0.52],
          [0.0, -0.53],
        ],
        48
      ),
      hoodie
    );
    sleeve.rotation.z = side * 0.14;
    sleeve.position.set(side * 0.02, -0.04, 0);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.05, 16, 40), ribMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.rotation.y = -side * 0.14;
    cuff.position.set(side * 0.1, -0.58, 0.0);
    const hand = new THREE.Group();
    hand.position.set(side * 0.11, -0.7, 0.03);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.06, 16), joint);
    wrist.position.y = 0.05;
    const palm = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.13, 0.09, 4, 0.035), blackMetal);
    hand.add(wrist, palm);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Group();
      f.position.set((i - 1.5) * 0.042, -0.07, 0.005);
      f.rotation.x = 0.2 + i * 0.04;
      const p1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.05, 4, 10), blackMetal);
      p1.position.y = -0.035;
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 8), joint);
      k.position.y = -0.075;
      const p2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.04, 4, 10), blackMetal);
      p2.position.set(0, -0.11, 0.012);
      p2.rotation.x = 0.35;
      f.add(p1, k, p2);
      hand.add(f);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.07, 4, 10), blackMetal);
    thumb.position.set(-side * 0.095, -0.03, 0.04);
    thumb.rotation.z = -side * 0.75;
    hand.add(thumb);
    arm.add(shoulder, sleeve, cuff, hand);
    inner.add(arm);
    return arm;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  const dispose = () => {
    pivot.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const m = o.material as THREE.Material;
        m.dispose();
      }
    });
    [glowDim, lightBlue, glow].forEach((m) => m.dispose());
    [knit, rib, faceTex].forEach((t) => t.dispose());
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
    camera.position.set(0, 1.6, 8.4);
    camera.lookAt(0, 0.25, 0);

    const robot = buildRobot(christmas);
    const pedestal = buildBase();
    scene.add(robot.pivot, pedestal.base);

    // informa onde fica o topo da cabeça (para o balão de fala)
    camera.updateMatrixWorld();
    const top = new THREE.Vector3(0, 1.58, 0).project(camera);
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
