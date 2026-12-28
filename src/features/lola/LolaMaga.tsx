/**
 * Lola maga: cena 16-bit (pixel art desenhada em canvas, 240×160 ampliado sem suavização).
 * Quatro episódios que se alternam sozinhos: dragão no castelo, lobos de sombra na floresta,
 * pintando com o Gogh no vilarejo e ritual na ponte. Sem botões.
 */
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const W = 240;
const H = 160;
const SCALE = 4; // canvas real 960×640: o zoom lento continua nítido
const EP_MS = 15000;
const FADE_MS = 900;

type G = CanvasRenderingContext2D;

/* ---------------- rasterizador de pixels (sem antisserrilhado) ---------------- */
const px = (g: G, x: number, y: number, w: number, h: number, c: string) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
};
function poly(g: G, pts: [number, number][], c: string) {
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const [, y] of pts) (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
  g.fillStyle = c;
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const yc = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const a = Math.round(xs[i]);
      const b = Math.round(xs[i + 1]);
      if (b > a) g.fillRect(a, y, b - a, 1);
    }
  }
}
function ell(g: G, cx: number, cy: number, rx: number, ry: number, c: string) {
  g.fillStyle = c;
  for (let y = -ry; y <= ry; y++) {
    const w = rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2));
    const a = Math.round(cx - w);
    const b = Math.round(cx + w);
    if (b > a) g.fillRect(a, Math.round(cy + y), b - a, 1);
  }
}
function line(g: G, x0: number, y0: number, x1: number, y1: number, c: string, t = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  g.fillStyle = c;
  for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n - (t - 1) / 2), Math.round(y0 + ((y1 - y0) * i) / n - (t - 1) / 2), t, t);
}
/* brilho em anéis de pixel com transparência */
function glow(g: G, x: number, y: number, r: number, c: string, a = 0.5) {
  g.save();
  for (let i = r; i > 0; i -= Math.max(1, r / 4)) {
    g.globalAlpha = (a * (r - i + 1)) / r / 3;
    ell(g, x, y, i, i, c);
  }
  g.restore();
}
/* degradê com pontilhado (dithering) — o jeito 16-bit de fazer céu */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function sky(g: G, stops: string[], y0 = 0, y1 = H) {
  const seg = (y1 - y0) / (stops.length - 1);
  for (let y = y0; y < y1; y++) {
    const f = (y - y0) / seg;
    const i = Math.min(stops.length - 2, Math.floor(f));
    const t = f - i;
    for (let x = 0; x < W; x += 1) {
      const th = BAYER[(y % 4) * 4 + (x % 4)] / 16;
      g.fillStyle = t > th ? stops[i + 1] : stops[i];
      // junta pixels iguais na linha para desenhar menos
      let run = 1;
      while (x + run < W && (t > BAYER[(y % 4) * 4 + ((x + run) % 4)] / 16) === t > th) run++;
      g.fillRect(x, y, run, 1);
      x += run - 1;
    }
  }
}
const rnd = (s: number) => {
  const x = Math.sin(s * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/* ---------------- a Lola ---------------- */
const LOLA = { kont: "#160826", capa: "#3a1666", capa2: "#2a0f4d", roupa: "#6a2fb0", roupa2: "#8f4fd9", luz: "#b27ef0", rosa: "#ff4fa3", rosa2: "#ff9ccf", rosto: "#08030f", olho: "#e0b3ff", ouro: "#ffd84d", madeira: "#6b4426" };
type Pose = "feitico" | "escudo" | "pintar" | "ritual";
/** desenha a Lola com os pés em (x, y); retorna a ponta do cajado */
function lola(g: G, x: number, y: number, t: number, pose: Pose, eyeColor = LOLA.olho): [number, number] {
  const b = Math.round(Math.sin(t / 700) * 1); // respiração
  const sway = Math.sin(t / 900) * 2;
  const ritual = pose === "ritual";
  const L = LOLA;
  const top = y - 72 + b;
  /* capa atrás, balançando */
  poly(g, [[x - 11, top + 28], [x + 11, top + 28], [x + 20 + sway, y - 1], [x + 8, y + 1], [x - 8, y + 1], [x - 21 + sway, y - 1]], L.kont);
  poly(g, [[x - 10, top + 29], [x + 10, top + 29], [x + 18 + sway, y - 2], [x - 19 + sway, y - 2]], L.capa2);
  poly(g, [[x - 9, top + 30], [x - 1, top + 30], [x - 6 + sway, y - 3], [x - 17 + sway, y - 3]], L.capa);
  /* pés */
  if (!ritual) {
    px(g, x - 7, y - 2, 5, 2, L.kont);
    px(g, x + 2, y - 2, 5, 2, L.kont);
  }
  /* túnica */
  poly(g, [[x - 8, top + 30], [x + 8, top + 30], [x + 14, y - 2], [x - 14, y - 2]], L.kont);
  poly(g, [[x - 7, top + 31], [x + 7, top + 31], [x + 13, y - 3], [x - 13, y - 3]], L.roupa);
  poly(g, [[x - 7, top + 31], [x - 3, top + 31], [x - 7, y - 3], [x - 13, y - 3]], L.roupa2);
  poly(g, [[x - 6, top + 32], [x - 5, top + 32], [x - 10, y - 4], [x - 11, y - 4]], L.luz);
  px(g, x - 13, y - 6, 27, 3, L.rosa); // barra rosa
  px(g, x - 12, y - 6, 25, 1, L.rosa2);
  line(g, x, top + 33, x, y - 7, L.rosa); // faixa central
  px(g, x - 7, top + 41, 15, 2, L.rosa); // cinto
  px(g, x - 1, top + 40, 3, 4, L.ouro);
  /* braço esquerdo (do lado da capa) */
  if (ritual) {
    poly(g, [[x - 7, top + 32], [x - 9, top + 36], [x - 22, top + 30 + b], [x - 21, top + 26 + b]], L.kont);
    poly(g, [[x - 7, top + 33], [x - 8, top + 35], [x - 21, top + 29 + b], [x - 20, top + 27 + b]], L.roupa2);
    px(g, x - 23, top + 26 + b, 3, 4, L.rosa);
  } else {
    poly(g, [[x - 8, top + 31], [x - 12, top + 48], [x - 7, top + 49], [x - 5, top + 34]], L.kont);
    poly(g, [[x - 8, top + 32], [x - 11, top + 47], [x - 8, top + 47], [x - 6, top + 34]], L.roupa2);
    px(g, x - 12, top + 46, 5, 2, L.rosa);
  }
  /* braço direito + cajado conforme a pose */
  const arm: Record<Pose, [number, number]> = { feitico: [x + 19, top + 36 + b], escudo: [x + 15, top + 38 + b], pintar: [x + 20, top + 40 + b], ritual: [x + 22, top + 30 + b] };
  const [hx, hy] = arm[pose];
  poly(g, [[x + 6, top + 31], [hx, hy - 3], [hx + 1, hy + 3], [x + 7, top + 39]], L.kont);
  poly(g, [[x + 6, top + 32], [hx - 1, hy - 2], [hx, hy + 2], [x + 7, top + 37]], L.roupa2);
  px(g, hx - 2, hy - 3, 3, 6, L.rosa);
  const lean = pose === "feitico" ? 5 : pose === "pintar" ? 8 : 0;
  const tip: [number, number] = [hx + 1 + lean, hy - 30];
  line(g, hx + 1 - lean * 0.4, hy + 14, tip[0], tip[1], L.kont, 3);
  line(g, hx + 1 - lean * 0.4, hy + 14, tip[0], tip[1], L.madeira, 1);
  px(g, hx - 1, hy - 1, 4, 3, L.kont); // mão (luva)
  /* capuz */
  const hx0 = x + 1;
  const hy0 = top + 16;
  poly(g, [[hx0 + 6, top - 4], [hx0 + 2, top + 2], [hx0 - 11, hy0 + 4], [hx0 - 12, top + 31], [hx0 + 11, top + 31], [hx0 + 11, hy0 + 2], [hx0 + 8, top + 3]], L.kont);
  poly(g, [[hx0 + 5, top - 2], [hx0 + 1, top + 3], [hx0 - 10, hy0 + 4], [hx0 - 11, top + 30], [hx0 + 10, top + 30], [hx0 + 10, hy0 + 2], [hx0 + 7, top + 4]], L.capa);
  poly(g, [[hx0 + 4, top], [hx0 - 1, top + 6], [hx0 - 8, hy0 + 4], [hx0 - 6, hy0 + 6], [hx0 + 2, top + 8]], L.roupa);
  /* rosto escondido: só a sombra e os olhos */
  ell(g, hx0, hy0 + 6, 7, 8, L.rosa);
  ell(g, hx0, hy0 + 6, 6, 7, L.rosto);
  const blink = (t % 4200) < 120;
  if (!blink) {
    glow(g, hx0 - 3, hy0 + 6, 4, eyeColor, 0.8);
    glow(g, hx0 + 3, hy0 + 6, 4, eyeColor, 0.8);
    px(g, hx0 - 4, hy0 + 5, 2, 2, eyeColor);
    px(g, hx0 + 2, hy0 + 5, 2, 2, eyeColor);
    px(g, hx0 - 4, hy0 + 5, 1, 1, "#ffffff");
    px(g, hx0 + 2, hy0 + 5, 1, 1, "#ffffff");
  } else {
    px(g, hx0 - 4, hy0 + 6, 2, 1, eyeColor);
    px(g, hx0 + 2, hy0 + 6, 2, 1, eyeColor);
  }
  /* broche de ouro */
  px(g, hx0 - 1, top + 29, 3, 3, L.ouro);
  /* orbe do cajado */
  const pulse = 3 + Math.sin(t / 260);
  glow(g, tip[0], tip[1], 9 + pulse, L.rosa, 0.9);
  ell(g, tip[0], tip[1], 3, 3, L.kont);
  ell(g, tip[0], tip[1], 2, 2, L.rosa);
  px(g, tip[0] - 1, tip[1] - 1, 1, 1, "#ffffff");
  return tip;
}

/* ---------------- partículas e clima ---------------- */
function mist(g: G, t: number, y: number, c: string, a = 0.18) {
  g.save();
  g.globalAlpha = a;
  for (let i = 0; i < 6; i++) {
    const x = ((i * 70 + t / (40 + i * 9)) % (W + 120)) - 80;
    ell(g, x, y + Math.sin(t / 2000 + i) * 3 + (i % 3) * 6, 38 + (i % 2) * 14, 4 + (i % 3), c);
  }
  g.restore();
}
function leaves(g: G, t: number, n: number, colors: string[]) {
  for (let i = 0; i < n; i++) {
    const sp = 18 + rnd(i) * 22;
    const y = ((t / 1000) * sp + rnd(i + 9) * H) % (H + 10) - 5;
    const x = (rnd(i + 3) * W + Math.sin(t / 700 + i) * 8 - (t / 1000) * 6) % W;
    px(g, (x + W) % W, y, 2, 1, colors[i % colors.length]);
    px(g, ((x + W) % W) + (Math.sin(t / 300 + i) > 0 ? 1 : 0), y + 1, 1, 1, colors[(i + 1) % colors.length]);
  }
}
function lantern(g: G, x: number, y: number, t: number, i: number, rope = 0) {
  const sw = Math.sin(t / 800 + i) * 2;
  if (rope) line(g, x, y - rope, x + sw, y, "#2b1a12");
  glow(g, x + sw, y + 4, 10, "#ffb84d", 0.7);
  px(g, x + sw - 2, y, 5, 1, "#2b1a12");
  px(g, x + sw - 2, y + 1, 5, 6, "#ff8a3d");
  px(g, x + sw - 1, y + 2, 3, 4, "#ffd27a");
  px(g, x + sw - 2, y + 7, 5, 1, "#2b1a12");
}

/* ---------------- Ep.01: dragão no castelo ---------------- */
function bgCastelo(g: G) {
  sky(g, ["#0c0620", "#1d0d3d", "#3a1660", "#5c1f6e"], 0, 120);
  for (let i = 0; i < 60; i++) px(g, rnd(i) * W, rnd(i + 7) * 80, 1, 1, i % 5 ? "#8e7fd0" : "#ffffff");
  // lua
  glow(g, 44, 30, 22, "#ffd9f0", 0.5);
  ell(g, 44, 30, 13, 13, "#fbe4ff");
  ell(g, 48, 27, 3, 3, "#e8c8f3");
  ell(g, 39, 34, 2, 2, "#e8c8f3");
  // montanhas
  poly(g, [[0, 120], [30, 92], [62, 110], [100, 84], [140, 112], [180, 90], [240, 116], [240, 130], [0, 130]], "#24103f");
  // castelo
  const c = "#170a2c";
  px(g, 150, 70, 70, 60, c);
  for (const [tx, th] of [[146, 40], [176, 56], [210, 46]] as const) {
    px(g, tx, 130 - th - 30, 14, th + 30, c);
    poly(g, [[tx - 2, 130 - th - 30], [tx + 7, 130 - th - 46], [tx + 16, 130 - th - 30]], "#2a1150");
    px(g, tx + 5, 130 - th - 16, 3, 5, "#ffcf5a");
  }
  for (let x = 150; x < 220; x += 6) px(g, x, 66, 4, 4, c);
  for (const [wx, wy] of [[160, 86], [196, 92], [166, 104], [204, 108]]) px(g, wx, wy, 3, 4, "#ffcf5a");
  // chão de pedra (terraço da Lola)
  px(g, 0, 128, W, 32, "#1b1030");
  for (let x = 0; x < W; x += 12) for (let y = 130; y < H; y += 7) px(g, x + ((y / 7) % 2) * 6, y, 11, 6, (x + y) % 3 ? "#2b1a48" : "#33205a");
}
function dragao(g: G, x: number, y: number, t: number) {
  const D = { k: "#0a1f1e", c: "#1d5c5a", c2: "#14423f", l: "#2f8f86", bar: "#e8c46a", bar2: "#c9a24a", chifre: "#efe3c4", olho: "#fff066" };
  const flap = Math.sin(t / 260) * 14;
  const bob = Math.sin(t / 520) * 3;
  y += bob;
  // asa de trás
  poly(g, [[x + 6, y - 6], [x + 26, y - 40 - flap], [x + 44, y - 30 - flap * 0.6], [x + 36, y - 10], [x + 20, y - 2]], D.k);
  poly(g, [[x + 7, y - 6], [x + 26, y - 38 - flap], [x + 42, y - 29 - flap * 0.6], [x + 35, y - 11], [x + 20, y - 3]], "#0f3a39");
  // cauda
  for (let i = 0; i < 14; i++) {
    const a = i / 14;
    const tx = x + 18 + i * 3.2;
    const ty = y + 6 + Math.sin(t / 400 + a * 4) * 5 * a + a * 10;
    ell(g, tx, ty, 4 - a * 3, 4 - a * 3, D.k);
    ell(g, tx, ty, 3 - a * 2.5, 3 - a * 2.5, D.c);
  }
  poly(g, [[x + 62, y + 18], [x + 70, y + 12], [x + 68, y + 22]], D.c2); // ponta da cauda
  // corpo
  ell(g, x + 8, y + 2, 19, 11, D.k);
  ell(g, x + 8, y + 2, 18, 10, D.c);
  ell(g, x + 6, y + 6, 13, 5, D.bar);
  for (let i = -10; i < 12; i += 4) px(g, x + 6 + i, y + 5, 2, 1, D.bar2); // listras da barriga
  for (let i = -8; i < 18; i += 4) px(g, x + 8 + i, y - 6 + Math.abs(i) * 0.08, 2, 1, D.l); // escamas
  for (let i = -6; i < 22; i += 5) poly(g, [[x + 6 + i, y - 8], [x + 8 + i, y - 12], [x + 10 + i, y - 8]], D.c2); // espinhos
  // pernas
  for (const lx of [x - 2, x + 14]) {
    px(g, lx, y + 9, 5, 8, D.k);
    px(g, lx + 1, y + 9, 3, 7, D.c2);
    px(g, lx - 1, y + 16, 7, 2, D.chifre);
  }
  // pescoço
  for (let i = 0; i < 9; i++) {
    const nx = x - 8 - i * 2.4;
    const ny = y - 2 - i * 2.2 + Math.sin(t / 600) * (i / 9) * 2;
    ell(g, nx, ny, 6 - i * 0.2, 6 - i * 0.2, D.k);
    ell(g, nx, ny, 5 - i * 0.2, 5 - i * 0.2, D.c);
    px(g, nx - 2, ny + 3, 4, 1, D.bar);
  }
  // cabeça
  const hx = x - 30;
  const hy = y - 22 + Math.sin(t / 600) * 2;
  const jaw = 2 + (Math.sin(t / 300) > 0 ? 3 : 1);
  poly(g, [[hx + 8, hy - 7], [hx - 14, hy - 3], [hx - 16, hy + 1], [hx + 8, hy + 3]], D.k);
  poly(g, [[hx + 7, hy - 6], [hx - 13, hy - 3], [hx - 15, hy], [hx + 7, hy + 2]], D.c);
  poly(g, [[hx + 6, hy + 3], [hx - 13, hy + 2 + jaw], [hx - 11, hy + 5 + jaw], [hx + 6, hy + 7]], D.k);
  poly(g, [[hx + 5, hy + 3], [hx - 12, hy + 3 + jaw], [hx - 10, hy + 4 + jaw], [hx + 5, hy + 6]], D.bar2);
  ell(g, hx + 4, hy - 2, 7, 6, D.c);
  poly(g, [[hx + 6, hy - 6], [hx + 18, hy - 15], [hx + 9, hy - 3]], D.chifre); // chifres
  poly(g, [[hx + 2, hy - 7], [hx + 10, hy - 18], [hx + 5, hy - 5]], D.chifre);
  px(g, hx - 1, hy - 4, 3, 2, D.olho);
  px(g, hx, hy - 4, 1, 2, D.k);
  px(g, hx - 13, hy - 3, 1, 1, D.k); // narina
  for (let i = 0; i < 4; i++) px(g, hx - 11 + i * 3, hy + 1, 1, 2, "#ffffff"); // dentes
  // asa da frente
  poly(g, [[x + 2, y - 4], [x - 6, y - 44 - flap], [x + 14, y - 46 - flap * 0.8], [x + 30, y - 30 - flap * 0.5], [x + 20, y - 6]], D.k);
  poly(g, [[x + 3, y - 5], [x - 5, y - 42 - flap], [x + 14, y - 44 - flap * 0.8], [x + 29, y - 30 - flap * 0.5], [x + 19, y - 7]], D.l);
  poly(g, [[x + 3, y - 5], [x + 14, y - 44 - flap * 0.8], [x + 19, y - 7]], D.c);
  for (const [ex, ey] of [[-5, -42 - flap], [14, -44 - flap * 0.8], [29, -30 - flap * 0.5]]) line(g, x + 3, y - 5, x + ex, y + ey, D.k);
  return [hx - 15, hy + 2 + jaw / 2] as [number, number];
}
function epDragao(g: G, t: number, bg: HTMLCanvasElement) {
  g.drawImage(bg, 0, 0);
  mist(g, t, 118, "#c79bff", 0.12);
  const mouth = dragao(g, 178, 66, t);
  const tip = lola(g, 70, 140, t, "feitico");
  // choque: raio rosa contra o fogo do dragão
  const mx = 118 + Math.sin(t / 700) * 6;
  const my = 58 + Math.sin(t / 500) * 3;
  for (let i = 0; i < 18; i++) {
    const a = i / 18;
    const fx = mouth[0] + (mx - mouth[0]) * a + (rnd(i + Math.floor(t / 80)) - 0.5) * 4;
    const fy = mouth[1] + (my - mouth[1]) * a + (rnd(i + 3 + Math.floor(t / 80)) - 0.5) * 6 * a;
    px(g, fx, fy, 3 - a * 2 + 1, 2, a < 0.5 ? "#ffd84d" : "#ff7a2f");
  }
  for (let i = 0; i <= 22; i++) {
    const a = i / 22;
    const jx = tip[0] + (mx - tip[0]) * a;
    const jy = tip[1] + (my - tip[1]) * a + Math.sin(a * 12 + t / 60) * 2;
    px(g, jx, jy, 2, 2, i % 3 ? "#ff4fa3" : "#ffd1ea");
  }
  glow(g, mx, my, 14 + Math.sin(t / 90) * 3, "#ffffff", 0.9);
  for (let i = 0; i < 10; i++) {
    const a = (t / 400 + i / 10) * Math.PI * 2;
    const r = 6 + ((t / 30 + i * 13) % 14);
    px(g, mx + Math.cos(a) * r, my + Math.sin(a) * r, 1, 1, i % 2 ? "#ff9ccf" : "#ffd84d");
  }
}

/* ---------------- Ep.02: lobos de sombra na floresta ---------------- */
function bgFloresta(g: G) {
  sky(g, ["#060d1a", "#0c1f2e", "#16303a", "#1f3b3c"], 0, 130);
  glow(g, 186, 34, 26, "#cfe9ff", 0.35);
  ell(g, 186, 34, 10, 10, "#e5f3ff");
  for (let layer = 0; layer < 3; layer++) {
    const col = ["#0f2630", "#0b1c24", "#071319"][layer];
    for (let i = 0; i < 12; i++) {
      const x = i * 24 + ((layer * 11) % 24) - 6;
      const h = 50 + rnd(i + layer * 20) * 40 + layer * 10;
      const yb = 128 + layer * 4;
      poly(g, [[x, yb - h], [x - 14, yb], [x + 14, yb]], col);
      poly(g, [[x, yb - h - 8], [x - 9, yb - h + 18], [x + 9, yb - h + 18]], col);
    }
  }
  px(g, 0, 130, W, 30, "#0d1d17");
  for (let i = 0; i < 80; i++) px(g, rnd(i + 2) * W, 131 + rnd(i + 5) * 28, 2, 1, i % 2 ? "#1b3a26" : "#244a2e");
}
function lobo(g: G, x: number, y: number, t: number, i: number) {
  const k = "#0b0614";
  const c = "#1a0f2e";
  const rim = "#4a2a80";
  const step = Math.sin(t / 220 + i * 2);
  const crouch = Math.round(Math.sin(t / 600 + i) * 1);
  // fumaça de sombra
  g.save();
  g.globalAlpha = 0.35;
  for (let s = 0; s < 4; s++) {
    const sy = ((t / 30 + s * 9 + i * 7) % 26);
    ell(g, x + 6 + s * 5 + Math.sin(t / 300 + s) * 2, y - 16 - sy, 3 - sy / 12, 3 - sy / 12, "#2a1650");
  }
  g.restore();
  // patas
  for (const [lx, ph] of [[x - 6, step], [x - 1, -step], [x + 12, -step], [x + 17, step]] as const) px(g, lx + ph, y - 7, 3, 7, k);
  // corpo
  ell(g, x + 6, y - 11 + crouch, 14, 6, k);
  ell(g, x + 6, y - 12 + crouch, 13, 5, c);
  line(g, x - 4, y - 16 + crouch, x + 16, y - 17 + crouch, rim);
  // cauda
  poly(g, [[x + 18, y - 14 + crouch], [x + 30, y - 20 + Math.sin(t / 300 + i) * 3], [x + 28, y - 14], [x + 19, y - 10 + crouch]], k);
  // cabeça (olhando para a Lola, à esquerda)
  poly(g, [[x - 6, y - 18 + crouch], [x - 20, y - 13 + crouch], [x - 19, y - 10 + crouch], [x - 6, y - 8 + crouch]], k);
  poly(g, [[x - 4, y - 19 + crouch], [x - 6, y - 25 + crouch], [x - 8, y - 18 + crouch]], k); // orelha
  poly(g, [[x, y - 18 + crouch], [x - 1, y - 24 + crouch], [x - 4, y - 18 + crouch]], k);
  ell(g, x - 4, y - 14 + crouch, 6, 5, c);
  // dentes e olho brilhando
  px(g, x - 18, y - 10 + crouch, 1, 2, "#e8e0ff");
  px(g, x - 15, y - 10 + crouch, 1, 2, "#e8e0ff");
  glow(g, x - 9, y - 15 + crouch, 4, "#ff3b6b", 0.9);
  px(g, x - 10, y - 15 + crouch, 2, 1, "#ff6b8f");
}
function epLobos(g: G, t: number, bg: HTMLCanvasElement) {
  g.drawImage(bg, 0, 0);
  mist(g, t, 120, "#9fd4d0", 0.16);
  lobo(g, 150, 142, t, 0);
  lobo(g, 182, 138, t, 1);
  lobo(g, 212, 143, t, 2);
  const tip = lola(g, 72, 142, t, "escudo");
  // escudo rosa e runas
  const r = 30 + Math.sin(t / 300) * 2;
  g.save();
  for (let a = -1.1; a <= 1.1; a += 0.05) {
    g.globalAlpha = 0.5 + 0.4 * Math.sin(a * 6 + t / 150);
    px(g, tip[0] + 4 + Math.cos(a) * r, tip[1] + 36 + Math.sin(a) * r * 1.4, 2, 2, a > 0 ? "#ff4fa3" : "#ff9ccf");
  }
  g.restore();
  for (let i = 0; i < 5; i++) {
    const a = t / 900 + (i / 5) * Math.PI * 2;
    const rx = tip[0] + Math.cos(a) * 12;
    const ry = tip[1] + Math.sin(a) * 6;
    px(g, rx, ry, 2, 3, "#ffd1ea");
    px(g, rx - 1, ry + 1, 4, 1, "#ff4fa3");
  }
  leaves(g, t, 26, ["#d9822b", "#b8541f", "#6aa84f", "#e3b23c"]);
  mist(g, t + 4000, 136, "#9fd4d0", 0.2);
}

/* ---------------- Ep.03: ajudando o Gogh a pintar no vilarejo ---------------- */
function bgVila(g: G) {
  sky(g, ["#3b1650", "#8a2d6b", "#e0567a", "#ffa36b"], 0, 110);
  ell(g, 120, 104, 22, 14, "#ffd27a");
  poly(g, [[0, 108], [40, 96], [90, 104], [140, 94], [200, 102], [240, 96], [240, 120], [0, 120]], "#5a2552");
  const casa = (x: number, w: number, h: number, wall: string, roof: string) => {
    const yb = 124;
    px(g, x, yb - h, w, h, wall);
    for (let i = 0; i < w; i += 6) px(g, x + i, yb - h, 1, h, "#3a1e14"); // enxaimel
    poly(g, [[x - 4, yb - h], [x + w / 2, yb - h - 16], [x + w + 4, yb - h]], roof);
    px(g, x + 4, yb - h + 6, 5, 5, "#ffd27a");
    px(g, x + w - 10, yb - h + 6, 5, 5, "#ffd27a");
    px(g, x + w / 2 - 3, yb - 10, 6, 10, "#3a1e14");
  };
  casa(4, 40, 30, "#d9b48a", "#8a2f2f");
  casa(54, 34, 38, "#c99f78", "#6b2b4a");
  casa(170, 44, 32, "#d9b48a", "#7a3a2a");
  casa(218, 30, 26, "#c99f78", "#8a2f2f");
  px(g, 0, 124, W, 36, "#6b4a3a");
  for (let x = 0; x < W; x += 10) for (let y = 126; y < H; y += 6) px(g, x + ((y / 6) % 2) * 5, y, 9, 5, (x + y) % 4 ? "#7d5846" : "#8a6450");
}
function gogh(g: G, x: number, y: number, t: number) {
  const k = "#1a120a";
  const pele = "#f0c8a0";
  const verde = "#3f8a3a";
  const verde2 = "#2c6a2a";
  const marrom = "#6b4426";
  const b = Math.round(Math.sin(t / 650) * 1);
  // pernas e botas
  px(g, x - 5, y - 14, 4, 12, marrom);
  px(g, x + 1, y - 14, 4, 12, marrom);
  px(g, x - 6, y - 3, 6, 3, k);
  px(g, x + 1, y - 3, 6, 3, k);
  // túnica
  poly(g, [[x - 8, y - 38 + b], [x + 8, y - 38 + b], [x + 10, y - 12], [x - 10, y - 12]], k);
  poly(g, [[x - 7, y - 37 + b], [x + 7, y - 37 + b], [x + 9, y - 13], [x - 9, y - 13]], verde);
  poly(g, [[x + 2, y - 37 + b], [x + 7, y - 37 + b], [x + 9, y - 13], [x + 4, y - 13]], verde2);
  px(g, x - 9, y - 22, 19, 2, marrom); // cinto
  // braço com pincel (pinta para a esquerda, no cavalete)
  const br = Math.sin(t / 240) * 4;
  line(g, x - 6, y - 34 + b, x - 15, y - 28 + br, k, 3);
  line(g, x - 6, y - 34 + b, x - 15, y - 28 + br, verde, 1);
  line(g, x - 15, y - 28 + br, x - 22, y - 33 + br, marrom);
  px(g, x - 24, y - 35 + br, 3, 3, ["#ff4fa3", "#ffd84d", "#6ad1ff"][Math.floor(t / 1500) % 3]);
  // cabeça
  ell(g, x, y - 45 + b, 6, 6, k);
  ell(g, x, y - 45 + b, 5, 5, pele);
  poly(g, [[x - 5, y - 47 + b], [x - 11, y - 52 + b], [x - 6, y - 44 + b]], pele); // orelha de elfo
  poly(g, [[x + 5, y - 47 + b], [x + 11, y - 52 + b], [x + 6, y - 44 + b]], pele);
  px(g, x - 3, y - 46 + b, 1, 2, k);
  px(g, x + 2, y - 46 + b, 1, 2, k);
  px(g, x - 1, y - 42 + b, 3, 1, "#b0584a");
  // cabelo e boina
  px(g, x - 6, y - 51 + b, 12, 3, marrom);
  ell(g, x + 1, y - 52 + b, 8, 3, "#4a2c18");
  px(g, x + 4, y - 56 + b, 2, 2, "#4a2c18");
}
function epGogh(g: G, t: number, bg: HTMLCanvasElement) {
  g.drawImage(bg, 0, 0);
  // varal de lanternas
  for (let i = 0; i < 7; i++) {
    const x = 12 + i * 36;
    const y = 18 + Math.sin(i * 0.9) * 4 + (i % 2) * 4;
    if (i < 6) line(g, x, y - 4, x + 36, 18 + Math.sin((i + 1) * 0.9) * 4 + ((i + 1) % 2) * 4 - 4, "#2b1a12");
    lantern(g, x, y, t, i, 4);
  }
  // cavalete e tela que vai sendo pintada
  const ex = 142;
  line(g, ex, 140, ex + 8, 96, "#5a3a1e", 2);
  line(g, ex + 22, 140, ex + 14, 96, "#5a3a1e", 2);
  line(g, ex + 11, 140, ex + 11, 110, "#5a3a1e", 2);
  px(g, ex - 2, 92, 26, 24, "#f4ecdc");
  px(g, ex - 2, 116, 26, 2, "#5a3a1e");
  const prog = (t % EP_MS) / EP_MS;
  const marks: [number, number, number, string][] = [
    [0, 0, 26, "#ffb3d6"], [0, 6, 26, "#ff8fc4"], [0, 12, 26, "#c79bff"], [2, 16, 10, "#3f8a3a"], [12, 15, 12, "#2c6a2a"], [16, 3, 4, "#ffd84d"], [5, 18, 6, "#ff4fa3"],
  ];
  marks.forEach(([mx, my, mw, c], i) => {
    if (prog > i / marks.length) px(g, ex - 2 + mx, 92 + my + (my < 16 ? 0 : 0), mw, my < 16 ? 5 : 4, c);
  });
  gogh(g, 182, 140, t);
  const tip = lola(g, 70, 140, t, "pintar");
  // faíscas de cor saindo do cajado para a tela
  for (let i = 0; i < 14; i++) {
    const a = ((t / 1400 + i / 14) % 1);
    const sx = tip[0] + (ex + 10 - tip[0]) * a;
    const sy = tip[1] + (100 - tip[1]) * a - Math.sin(a * Math.PI) * 18;
    px(g, sx, sy, 2, 2, ["#ff4fa3", "#ffd84d", "#6ad1ff", "#c79bff"][i % 4]);
  }
  leaves(g, t, 10, ["#ffb3d6", "#ffd84d"]);
}

/* ---------------- Ep.04: ritual na ponte ---------------- */
function bgPonte(g: G) {
  sky(g, ["#05041a", "#120a3a", "#2a1060", "#3d1670"], 0, 112);
  for (let i = 0; i < 90; i++) px(g, rnd(i + 11) * W, rnd(i + 31) * 100, 1, 1, i % 6 ? "#7f74c9" : "#ffffff");
  poly(g, [[0, 112], [50, 98], [110, 108], [170, 96], [240, 106], [240, 118], [0, 118]], "#1a0d3a");
  // rio
  px(g, 0, 118, W, 42, "#0d1240");
  // ponte de pedra
  px(g, 0, 118, W, 10, "#2a2050");
  for (let x = 0; x < W; x += 10) px(g, x + 1, 119, 8, 4, "#3a2d6a");
  ell(g, 120, 140, 46, 16, "#0d1240"); // arco
  for (const ax of [40, 200]) ell(g, ax, 142, 22, 12, "#0d1240");
  px(g, 0, 112, W, 2, "#3a2d6a"); // corrimão
  for (let x = 6; x < W; x += 26) px(g, x, 106, 3, 8, "#3a2d6a");
}
function epPonte(g: G, t: number, bg: HTMLCanvasElement) {
  g.drawImage(bg, 0, 0);
  // reflexos no rio
  for (let i = 0; i < 16; i++) {
    const y = 132 + (i % 6) * 4;
    const x = (rnd(i) * W + Math.sin(t / 600 + i) * 6) % W;
    px(g, x, y, 6 + (i % 3) * 3, 1, i % 3 ? "#2c3a8a" : "#ff4fa3");
  }
  // chuva de estrelas
  for (let i = 0; i < 9; i++) {
    const per = 2200 + rnd(i) * 1800;
    const a = ((t + rnd(i + 4) * per) % per) / per;
    const sx = rnd(i + 20) * W * 1.2 - a * 80;
    const sy = a * 110 - 10;
    for (let k = 0; k < 8; k++) px(g, sx + k * 2, sy - k, 1, 1, k === 0 ? "#ffffff" : k < 3 ? "#ffd1ea" : "#8f6fe0");
  }
  for (const lx of [32, 84, 156, 208]) lantern(g, lx, 98, t, lx, 0);
  // círculo mágico no chão da ponte
  const fy = 116;
  g.save();
  g.globalAlpha = 0.55 + 0.25 * Math.sin(t / 300);
  for (let a = 0; a < Math.PI * 2; a += 0.04) px(g, 120 + Math.cos(a) * 30, fy + Math.sin(a) * 5, 1, 1, "#ff4fa3");
  for (let a = 0; a < Math.PI * 2; a += 0.06) px(g, 120 + Math.cos(a) * 22, fy + Math.sin(a) * 3.5, 1, 1, "#ff9ccf");
  g.restore();
  const lev = 18 + Math.sin(t / 700) * 3;
  glow(g, 120, fy - 2, 26, "#ff4fa3", 0.35);
  // runas girando ao redor
  for (let i = 0; i < 10; i++) {
    const a = t / 1400 + (i / 10) * Math.PI * 2;
    const rx = 120 + Math.cos(a) * 34;
    const ry = fy - 34 - lev + Math.sin(a) * 9;
    const front = Math.sin(a) > 0;
    const c = front ? "#ffd1ea" : "#8f4fd9";
    // glifo de 3×4
    const s = i % 3;
    px(g, rx, ry, 3, 1, c);
    px(g, rx + (s === 1 ? 2 : 0), ry + 1, 1, 2, c);
    px(g, rx + (s === 2 ? 0 : 1), ry + 3, 2, 1, c);
    if (front) px(g, rx + 1, ry + 1, 1, 1, "#ff4fa3");
  }
  lola(g, 120, fy - lev, t, "ritual");
  // poeira de luz subindo
  for (let i = 0; i < 16; i++) {
    const a = ((t / 2200 + rnd(i)) % 1);
    px(g, 92 + rnd(i + 2) * 56 + Math.sin(t / 400 + i) * 2, fy - a * 70, 1, 1, i % 2 ? "#ff9ccf" : "#ffd84d");
  }
}

/* ---------------- episódios ---------------- */
interface Ep {
  n: string;
  titulo: string;
  bg: (g: G) => void;
  draw: (g: G, t: number, bg: HTMLCanvasElement) => void;
  foco: [number, number];
  falas?: { quem: "lola" | "gogh"; txt: string; de: number; ate: number }[];
}
const EPS: Ep[] = [
  { n: "01", titulo: "O dragão do castelo", bg: bgCastelo, draw: epDragao, foco: [128, 72] },
  { n: "02", titulo: "Lobos de sombra", bg: bgFloresta, draw: epLobos, foco: [124, 100] },
  {
    n: "03",
    titulo: "As cores do Gogh",
    bg: bgVila,
    draw: epGogh,
    foco: [120, 100],
    falas: [
      { quem: "gogh", txt: "Lola! Falta cor no meu céu…", de: 0.06, ate: 0.32 },
      { quem: "lola", txt: "Deixa comigo. Rosa, sempre rosa.", de: 0.36, ate: 0.62 },
      { quem: "gogh", txt: "Agora sim! Ficou mágico!", de: 0.68, ate: 0.94 },
    ],
  },
  { n: "04", titulo: "O ritual da ponte", bg: bgPonte, draw: epPonte, foco: [120, 80] },
];

export function LolaMaga({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ep, setEp] = useState(0);
  const [prog, setProg] = useState(0);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const scene = document.createElement("canvas");
    scene.width = W;
    scene.height = H;
    const g = scene.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    ctx.imageSmoothingEnabled = false;
    /* fundos estáticos de cada episódio, desenhados uma vez */
    const bgs = EPS.map((e) => {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const cg = c.getContext("2d")!;
      e.bg(cg);
      return c;
    });
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let raf = 0;
    let last = 0;
    let visible = true;
    let lastEp = -1;
    const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
    io.observe(cv);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      if (now - last < 1000 / 30) return; // 30 quadros por segundo bastam para pixel art
      last = now;
      const run = Math.max(0, now - start); // o 1º quadro pode chegar com horário anterior ao início
      const el = reduce ? 0 : run;
      const idx = Math.floor(run / EP_MS) % EPS.length;
      const local = run % EP_MS;
      const e = EPS[idx];
      g.clearRect(0, 0, W, H);
      e.draw(g, reduce ? 4000 : el, bgs[idx]);
      /* zoom lento na direção da cena */
      const z = reduce ? 1 : 1 + 0.1 * (local / EP_MS);
      const sw = W / z;
      const sh = H / z;
      const sx = Math.min(W - sw, Math.max(0, e.foco[0] - sw / 2));
      const sy = Math.min(H - sh, Math.max(0, e.foco[1] - sh / 2));
      ctx.drawImage(scene, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
      /* passagem entre episódios: escurece e clareia */
      const f = local < FADE_MS ? 1 - local / FADE_MS : local > EP_MS - FADE_MS ? (local - (EP_MS - FADE_MS)) / FADE_MS : 0;
      if (f > 0) {
        ctx.fillStyle = `rgba(8,3,15,${f})`;
        ctx.fillRect(0, 0, cv.width, cv.height);
      }
      if (idx !== lastEp) {
        lastEp = idx;
        setEp(idx);
      }
      setProg(local / EP_MS);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  const e = EPS[ep];
  const fala = e.falas?.find((f) => prog >= f.de && prog <= f.ate);
  return (
    <div className={cn("relative overflow-hidden", className)} role="img" aria-label={`Lola, a maga, em cena 16-bit. Episódio ${e.n}: ${e.titulo}.`}>
      <canvas ref={ref} width={W * SCALE} height={H * SCALE} className="block h-full w-full object-cover [image-rendering:pixelated]" />
      {/* faixa de abertura do episódio */}
      <p
        key={ep}
        className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-[4px] border-2 border-[#ff4fa3] bg-[#120822]/85 px-2 py-1 font-mono text-[10px] font-black uppercase tracking-[0.14em] text-[#ffd1ea] shadow-[3px_3px_0_#000] animate-in fade-in slide-in-from-left-2 duration-500 sm:text-[11px]"
      >
        <span className="text-[#ff4fa3]">Ep.{e.n}</span> {e.titulo}
      </p>
      {/* balões de fala do episódio do Gogh */}
      {fala && (
        <p
          key={fala.txt}
          className={cn(
            "pointer-events-none absolute max-w-[46%] rounded-[4px] border-2 border-[#000] bg-[#fff4fb] px-2 py-1 font-mono text-[10px] font-bold leading-tight text-[#1a0b2e] shadow-[3px_3px_0_#000] animate-in fade-in zoom-in-95 duration-300 sm:text-[11px]",
            fala.quem === "gogh" ? "right-[6%] top-[22%]" : "left-[8%] top-[20%]"
          )}
        >
          <span className={cn("mr-1 font-black uppercase", fala.quem === "gogh" ? "text-[#2c6a2a]" : "text-[#d81b7a]")}>{fala.quem === "gogh" ? "Gogh:" : "Lola:"}</span>
          {fala.txt}
        </p>
      )}
    </div>
  );
}
