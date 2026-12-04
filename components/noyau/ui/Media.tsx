"use client";

import { useEffect, useRef } from "react";
import { nlive } from "@/lib/noyau";

/**
 * Couche média WebGL. Les vignettes ne sont pas des <img> : un bloc HTML
 * vide (<MediaSlot>) réserve la place, et une seule toile plein écran les
 * dessine à leur position exacte, chaque image.
 *
 *  - noir & blanc par défaut, la couleur revient au survol ;
 *  - loupe qui bombe l'image sous le curseur ;
 *  - ondulation et décalage RGB selon la vitesse du scroll ;
 *  - apparition par une vague qui remonte.
 */

interface Slot {
  el: HTMLElement;
  src: string | null;
  label: string;
  code: string;
  tex: WebGLTexture | null;
  aspect: number;
  hover: number;
  hoverT: number;
  reveal: number;
  mx: number;
  my: number;
}

const slots = new Set<Slot>();
let notify: (() => void) | null = null;

/** emplacement de la sculpture de particules (une seule à la fois) */
let sculptEl: HTMLElement | null = null;
export function SculptureSlot({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    sculptEl = ref.current;
    return () => {
      if (sculptEl === ref.current) sculptEl = null;
    };
  }, []);
  return <div ref={ref} className={className} aria-hidden="true" />;
}

/** Monogramme Y, grille 5 × 5 — le même que la transition. */
const Y_CELLS: [number, number][] = [
  [0, 0], [4, 0], [0, 1], [1, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3], [2, 4],
];

/** Points dans les blocs du Y, surtout sur leurs faces (forme nette). */
function sculptPoints(count: number) {
  const data = new Float32Array(count * 8); // cible xyz, départ xyz, graine, profondeur de coque
  for (let i = 0; i < count; i++) {
    const [cx, cy] = Y_CELLS[(Math.random() * Y_CELLS.length) | 0];
    let x = Math.random();
    let y = Math.random();
    let z = Math.random();
    // 70 % des points plaqués sur une face du bloc
    const shell = Math.random() < 0.7;
    if (shell) {
      const f = (Math.random() * 3) | 0;
      if (f === 0) x = Math.random() < 0.5 ? 0 : 1;
      else if (f === 1) y = Math.random() < 0.5 ? 0 : 1;
      else z = Math.random() < 0.5 ? 0 : 1;
    }
    const tx = ((cx + x) / 5 - 0.5) * 2;
    const ty = -((cy + y) / 5 - 0.5) * 2;
    const tz = (z - 0.5) * 0.42;
    // départ : nuage diffus autour de la forme
    const a = Math.random() * Math.PI * 2;
    const b = Math.acos(2 * Math.random() - 1);
    const r = 1.6 + Math.random() * 2.2;
    data.set([tx, ty, tz, Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r * 0.7, Math.sin(b) * Math.sin(a) * r, Math.random(), shell ? 1 : 0], i * 8);
  }
  return data;
}

const SCULPT_VERT = /* glsl */ `#version 300 es
in vec3 aTarget;
in vec3 aStart;
in float aSeed;
in float aShell;
uniform vec2 uView;
uniform vec4 uRect;     // zone à l'écran (px)
uniform float uForm;    // 0 dispersé -> 1 assemblé
uniform float uTime;
uniform vec2 uMouse;    // px
uniform vec2 uRot;      // lacet, tangage
uniform float uDpr;
out float vA;
void main() {
  float k = clamp(uForm * 1.5 - aSeed * 0.5, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec3 p = mix(aStart, aTarget, k);
  // respiration : chaque grain dérive un peu, plus fort quand c'est dispersé
  float t = uTime * (0.6 + aSeed);
  p += vec3(sin(t + aSeed * 40.0), cos(t * 0.8 + aSeed * 17.0), sin(t * 0.7 + aSeed * 9.0)) * mix(0.09, 0.012, k);
  // rotation
  float cy = cos(uRot.x), sy = sin(uRot.x), cp = cos(uRot.y), sp = sin(uRot.y);
  p = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z);
  p = vec3(p.x, cp * p.y - sp * p.z, sp * p.y + cp * p.z);
  // caméra à distance 3 : profondeur bornée, jamais de grain « dans l'objectif »
  float persp = 3.0 / (3.0 + clamp(p.z, -1.6, 4.0));
  float scale = min(uRect.z, uRect.w) * 0.3;
  vec2 c = uRect.xy + uRect.zw * 0.5;
  vec2 px = c + vec2(p.x, -p.y) * scale * persp;
  // le curseur creuse la sculpture
  vec2 d = px - uMouse;
  float r = length(d);
  px += d / max(r, 1.0) * smoothstep(130.0, 0.0, r) * 46.0;
  vec2 ndc = px / uView * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
  gl_PointSize = min(3.2, 1.0 + 1.1 * persp * persp + aShell * 0.4) * uDpr;
  float twinkle = 0.75 + 0.25 * sin(uTime * 3.0 + aSeed * 60.0);
  vA = (0.25 + 0.55 * aShell) * twinkle * min(persp, 1.4) * mix(0.35, 1.0, k) * smoothstep(0.0, 0.25, uForm + 0.15);
}`;

const SCULPT_FRAG = /* glsl */ `#version 300 es
precision highp float;
in float vA;
out vec4 outColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.4, 1.0, r)) * vA;
  if (a < 0.003) discard;
  outColor = vec4(vec3(0.95), a);
}`;

const LINE_VERT = /* glsl */ `#version 300 es
in vec3 aP;          // x, y (px), intensité
uniform vec2 uView;
out float vI;
void main() {
  vI = aP.z;
  vec2 ndc = aP.xy / uView * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
}`;
const LINE_FRAG = /* glsl */ `#version 300 es
precision highp float;
in float vI;
uniform float uAlpha;
out vec4 outColor;
void main() { outColor = vec4(vec3(0.92, 0.95, 1.0), vI * uAlpha); }`;

/** Filaments : branches brisées qui partent de la base et rampent au sol. */
function filaments(cx: number, cy: number, spread: number) {
  const out: number[] = [];
  const branch = (x: number, y: number, ang: number, len: number, depth: number, inten: number) => {
    let px = x;
    let py = y;
    const n = Math.max(4, Math.round(len / 9));
    for (let i = 0; i < n; i++) {
      ang += (Math.random() - 0.5) * 0.9;
      const nx = px + Math.cos(ang) * (len / n);
      const ny = py + Math.sin(ang) * (len / n) * 0.35; // écrasé : rampe au sol
      const fade = inten * (1 - i / n);
      out.push(px, py, fade, nx, ny, fade * 0.92);
      if (depth < 2 && Math.random() < 0.16) branch(nx, ny, ang + (Math.random() - 0.5) * 1.6, len * 0.45, depth + 1, fade * 0.8);
      px = nx;
      py = ny;
    }
  };
  const count = 7;
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1;
    const ang = (side > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.7;
    branch(cx + (Math.random() - 0.5) * spread * 0.2, cy, ang, spread * (0.35 + Math.random() * 0.45), 0, 0.55 + Math.random() * 0.45);
  }
  return new Float32Array(out);
}

export function MediaSlot({
  src,
  label,
  code,
  className = "",
}: {
  src: string | null | undefined;
  label: string;
  code: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const s: Slot = { el, src: src ?? null, label, code, tex: null, aspect: 1.6, hover: 0, hoverT: 0, reveal: 0, mx: 0.5, my: 0.5 };
    const root = (el.closest(".media-root") as HTMLElement) ?? el;
    const enter = () => (s.hoverT = 1);
    const leave = () => (s.hoverT = 0);
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      s.mx = (e.clientX - r.left) / r.width;
      s.my = (e.clientY - r.top) / r.height;
    };
    root.addEventListener("pointerenter", enter);
    root.addEventListener("pointerleave", leave);
    root.addEventListener("pointermove", move);
    slots.add(s);
    notify?.();
    return () => {
      slots.delete(s);
      root.removeEventListener("pointerenter", enter);
      root.removeEventListener("pointerleave", leave);
      root.removeEventListener("pointermove", move);
    };
  }, [src, label, code]);
  return <div ref={ref} className={`media-slot ${className}`} aria-hidden="true" />;
}

/** Vignette neutre générée tant qu'aucune image n'est fournie. */
function placeholder(label: string, code: string) {
  const c = document.createElement("canvas");
  c.width = 1280;
  c.height = 800;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 1280, 800);
  grad.addColorStop(0, "#1b1b1b");
  grad.addColorStop(1, "#070707");
  g.fillStyle = grad;
  g.fillRect(0, 0, 1280, 800);
  // trame : la vignette attend son image
  g.strokeStyle = "rgba(255,255,255,0.07)";
  g.lineWidth = 1;
  for (let x = 0; x <= 1280; x += 64) {
    g.beginPath();
    g.moveTo(x + 0.5, 0);
    g.lineTo(x + 0.5, 800);
    g.stroke();
  }
  for (let y = 0; y <= 800; y += 64) {
    g.beginPath();
    g.moveTo(0, y + 0.5);
    g.lineTo(1280, y + 0.5);
    g.stroke();
  }
  // grand numéro en contour
  g.font = '200 520px "Archivo Variable", "Archivo", sans-serif';
  (g as CanvasRenderingContext2D & { fontStretch?: string }).fontStretch = "expanded";
  g.textBaseline = "alphabetic";
  g.strokeStyle = "rgba(255,255,255,0.55)";
  g.lineWidth = 2;
  g.strokeText(code, 40, 720);
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.font = '400 26px "IBM Plex Mono", monospace';
  g.fillText(label.toUpperCase(), 48, 76);
  g.fillStyle = "rgba(255,255,255,0.45)";
  g.fillText("VIGNETTE À VENIR", 48, 116);
  return c;
}

const VERT = /* glsl */ `#version 300 es
in vec2 aUv;
uniform vec4 uRect;      // x, y, w, h en pixels (origine en haut à gauche)
uniform vec2 uView;
uniform float uVel;
uniform float uHover;
out vec2 vUv;
void main() {
  vUv = aUv;
  vec2 p = uRect.xy + aUv * uRect.zw;
  // la plaque ondule avec la vitesse : le centre traîne derrière les bords
  // feuille souple : le centre traîne derrière les bords (courbure),
  // chaque colonne s'incline vers l'extérieur (torsion), et la plaque
  // s'étire un peu dans le sens du mouvement
  float side = clamp(((uRect.x + uRect.z * 0.5) / uView.x) * 2.0 - 1.0, -1.0, 1.0);
  p.y += sin(aUv.x * 3.14159) * uVel * 0.16 * uRect.w;
  p.y += (aUv.x - 0.5) * side * uVel * 0.22 * uRect.w;
  p.y += (aUv.y - 0.5) * abs(uVel) * 0.08 * uRect.w;
  p.x += (aUv.y - 0.5) * uVel * 0.05 * uRect.w * side;
  // au survol, elle s'avance très légèrement
  p += (aUv - 0.5) * uRect.zw * 0.02 * uHover;
  vec2 ndc = (p / uView) * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
}`;

const FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec4 uRect;
uniform float uAspect;   // image
uniform float uHover;
uniform vec2 uMouse;
uniform float uVel;
uniform float uReveal;
uniform float uTime;
uniform float uRadius;

vec2 cover(vec2 uv) {
  float ra = uRect.z / uRect.w;
  vec2 s = ra > uAspect ? vec2(1.0, uAspect / ra) : vec2(ra / uAspect, 1.0);
  return (uv - 0.5) * s + 0.5;
}

float rounded(vec2 uv) {
  vec2 px = uv * uRect.zw;
  vec2 q = abs(px - uRect.zw * 0.5) - (uRect.zw * 0.5 - uRadius);
  float d = length(max(q, 0.0)) - uRadius;
  return 1.0 - smoothstep(-1.0, 1.0, d);
}

void main() {
  vec2 uv = vUv;
  // zoom doux au survol
  uv = (uv - 0.5) * (1.0 - 0.06 * uHover) + 0.5;
  // loupe : l'image bombe sous le curseur
  vec2 asp = vec2(uRect.z / uRect.w, 1.0);
  vec2 d = (uv - uMouse) * asp;
  float r = length(d);
  float lens = smoothstep(0.32, 0.0, r) * uHover;
  uv -= d / asp * lens * 0.22;

  vec2 tuv = cover(uv);
  float shift = 0.004 * uHover + abs(uVel) * 0.009;
  vec3 col;
  col.r = texture(uTex, tuv + vec2(shift, 0.0)).r;
  col.g = texture(uTex, tuv).g;
  col.b = texture(uTex, tuv - vec2(shift, 0.0)).b;

  // noir & blanc par défaut ; la couleur revient au survol, depuis le curseur
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float colorize = smoothstep(0.0, 0.9, uHover * 1.6 - r * 0.9);
  col = mix(vec3(lum) * 1.02, col, clamp(colorize, 0.0, 1.0));
  // anneau de la loupe
  col += smoothstep(0.012, 0.0, abs(r - 0.32 * uHover)) * 0.18 * uHover;

  // apparition : une vague qui remonte
  float edge = uReveal * 1.25 - 0.12 + 0.04 * sin(vUv.x * 9.0 + uTime * 2.0);
  float show = smoothstep(edge, edge - 0.04, 1.0 - vUv.y);
  col = mix(vec3(0.0), col, smoothstep(0.0, 0.25, uReveal));

  // grain
  float n = fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - 0.5) * 0.04;

  outColor = vec4(col, rounded(vUv) * show);
}`;

const DUST_VERT = /* glsl */ `#version 300 es
in vec4 aSeed;            // x, y, profondeur, phase
uniform vec2 uView;
uniform float uTime;
uniform vec2 uMouse;      // pixels
uniform float uScroll;
uniform float uDpr;
uniform float uAmount;
out float vAlpha;
out float vBlur;
void main() {
  float depth = aSeed.z;                       // 0 loin, 1 tout près
  float t = uTime * (0.012 + 0.02 * aSeed.w);
  vec2 p = aSeed.xy;
  p.y = fract(p.y - t - uScroll * 0.00005 * (0.3 + depth * 1.7));   // monte lentement, parallaxe au scroll
  p.x += sin(uTime * 0.2 + aSeed.w * 6.28) * 0.01 * (0.5 + depth);
  vec2 px = p * uView;
  // les grains proches s'écartent du curseur
  vec2 d = px - uMouse;
  float r = length(d);
  px += d / max(r, 1.0) * smoothstep(160.0, 0.0, r) * 60.0 * depth;
  vec2 ndc = px / uView * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
  // plus dense et plus lumineux dans l'axe du faisceau
  float beam = exp(-pow((p.x - 0.5) / (0.1 + p.y * 0.3), 2.0));
  vAlpha = (0.22 + 0.95 * beam) * (0.4 + 0.6 * depth) * uAmount;
  vBlur = smoothstep(0.82, 1.0, depth);        // premier plan : bokeh flou
  gl_PointSize = (1.2 + depth * depth * 4.0 + vBlur * 18.0) * uDpr;
}`;

const DUST_FRAG = /* glsl */ `#version 300 es
precision highp float;
in float vAlpha;
in float vBlur;
uniform vec3 uColor;
out vec4 outColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float soft = mix(0.15, 1.0, vBlur);
  float a = (1.0 - smoothstep(1.0 - soft, 1.0, r)) * vAlpha * mix(1.0, 0.25, vBlur);
  if (a < 0.003) discard;
  outColor = vec4(uColor, a);
}`;

const SHARD_VERT = /* glsl */ `#version 300 es
in vec2 aQ;
uniform vec2 uView;
uniform vec2 uPos;
uniform float uAng;
uniform float uLen;
uniform float uWid;
out vec2 vQ;
void main() {
  vQ = aQ;
  vec2 dir = vec2(cos(uAng), sin(uAng));
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 px = uPos + dir * aQ.x * uLen + nrm * aQ.y * uWid * 1.6;
  vec2 ndc = px / uView * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
}`;

const SHARD_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vQ;
uniform float uTime;
uniform float uAlpha;
out vec4 outColor;
void main() {
  float u = vQ.x;
  float v = vQ.y * 1.6;
  // profil d'éclat : effilé aux deux bouts, une arête brisée
  float w = (1.0 - u * u) * (0.85 + 0.15 * sin(u * 5.0 + 1.3));
  float edge = abs(v + 0.12 * u) - w * 0.9;
  float aa = fwidth(edge) * 1.5;
  float body = 1.0 - smoothstep(-aa, aa, edge);
  if (body < 0.002) discard;
  // irisation : le spectre glisse le long de l'éclat
  vec3 spec = 0.5 + 0.5 * cos(6.2831 * (u * 0.55 + v * 0.3 + uTime * 0.12 + vec3(0.0, 0.33, 0.67)));
  float core = exp(-pow(v / (0.16 * w + 0.03), 2.0));
  float rim = smoothstep(-0.3, 0.0, edge);
  vec3 col = spec * (0.55 + 0.6 * rim) + vec3(1.0) * core * 0.9;
  outColor = vec4(col, body * uAlpha * (0.5 + 0.5 * max(core, rim)));
}`;

export function MediaLayer() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: false, antialias: true });
    if (!ctx) {
      document.documentElement.classList.add("no-media-gl");
      return;
    }
    const gl: WebGL2RenderingContext = ctx;
    const sh = (t: number, s: string) => {
      const o = gl.createShader(t)!;
      gl.shaderSource(o, s);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o));
      return o;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);

    /* ---- poussière ---- */
    const dprog = gl.createProgram()!;
    gl.attachShader(dprog, sh(gl.VERTEX_SHADER, DUST_VERT));
    gl.attachShader(dprog, sh(gl.FRAGMENT_SHADER, DUST_FRAG));
    gl.linkProgram(dprog);
    const coarse = matchMedia("(pointer: coarse)").matches;
    const COUNT = coarse ? 1400 : 3600;
    const seeds = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) {
      seeds[i * 4] = Math.random();
      seeds[i * 4 + 1] = Math.random();
      seeds[i * 4 + 2] = Math.pow(Math.random(), 2.2); // surtout du lointain, quelques grains proches
      seeds[i * 4 + 3] = Math.random();
    }
    const dvao = gl.createVertexArray();
    gl.bindVertexArray(dvao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    const dloc = gl.getAttribLocation(dprog, "aSeed");
    gl.enableVertexAttribArray(dloc);
    gl.vertexAttribPointer(dloc, 4, gl.FLOAT, false, 0, 0);
    const dn = ["uView", "uTime", "uMouse", "uScroll", "uDpr", "uAmount", "uColor"] as const;
    const du = Object.fromEntries(dn.map((n) => [n, gl.getUniformLocation(dprog, n)])) as Record<(typeof dn)[number], WebGLUniformLocation | null>;
    const mouse = { x: -9999, y: -9999 };
    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    /* ---- sculpture de particules ---- */
    const cprog = gl.createProgram()!;
    gl.attachShader(cprog, sh(gl.VERTEX_SHADER, SCULPT_VERT));
    gl.attachShader(cprog, sh(gl.FRAGMENT_SHADER, SCULPT_FRAG));
    gl.linkProgram(cprog);
    const SCOUNT = coarse ? 9000 : 24000;
    const cvao = gl.createVertexArray();
    gl.bindVertexArray(cvao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, sculptPoints(SCOUNT), gl.STATIC_DRAW);
    ([["aTarget", 3, 0], ["aStart", 3, 12], ["aSeed", 1, 24], ["aShell", 1, 28]] as const).forEach(([n, size, off]) => {
      const l = gl.getAttribLocation(cprog, n);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, size, gl.FLOAT, false, 32, off);
    });
    const cn = ["uView", "uRect", "uForm", "uTime", "uMouse", "uRot", "uDpr"] as const;
    const cu = Object.fromEntries(cn.map((n) => [n, gl.getUniformLocation(cprog, n)])) as Record<(typeof cn)[number], WebGLUniformLocation | null>;
    const lprog = gl.createProgram()!;
    gl.attachShader(lprog, sh(gl.VERTEX_SHADER, LINE_VERT));
    gl.attachShader(lprog, sh(gl.FRAGMENT_SHADER, LINE_FRAG));
    gl.linkProgram(lprog);
    const lvao = gl.createVertexArray();
    gl.bindVertexArray(lvao);
    const lbuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, lbuf);
    const lloc = gl.getAttribLocation(lprog, "aP");
    gl.enableVertexAttribArray(lloc);
    gl.vertexAttribPointer(lloc, 3, gl.FLOAT, false, 0, 0);
    const lu = { view: gl.getUniformLocation(lprog, "uView"), alpha: gl.getUniformLocation(lprog, "uAlpha") };
    const sculpt = { form: 0, yaw: 0, pitch: 0, nextBolt: 0, lineCount: 0 };

    /* ---- éclat de prisme ---- */
    const sprog = gl.createProgram()!;
    gl.attachShader(sprog, sh(gl.VERTEX_SHADER, SHARD_VERT));
    gl.attachShader(sprog, sh(gl.FRAGMENT_SHADER, SHARD_FRAG));
    gl.linkProgram(sprog);
    const svao = gl.createVertexArray();
    gl.bindVertexArray(svao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const sloc = gl.getAttribLocation(sprog, "aQ");
    gl.enableVertexAttribArray(sloc);
    gl.vertexAttribPointer(sloc, 2, gl.FLOAT, false, 0, 0);
    const sn = ["uView", "uPos", "uAng", "uLen", "uWid", "uTime", "uAlpha"] as const;
    const su = Object.fromEntries(sn.map((n) => [n, gl.getUniformLocation(sprog, n)])) as Record<(typeof sn)[number], WebGLUniformLocation | null>;
    const shard = { x: -999, y: -999, ang: -0.9, len: 60, alpha: 0 };

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.useProgram(prog);

    // plaque subdivisée (pour l'ondulation)
    const N = 24;
    const verts: number[] = [];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a = [i / N, j / N];
        const b = [(i + 1) / N, j / N];
        const c = [i / N, (j + 1) / N];
        const d = [(i + 1) / N, (j + 1) / N];
        verts.push(...a, ...b, ...c, ...c, ...b, ...d);
      }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aUv");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const names = ["uRect", "uView", "uVel", "uHover", "uTex", "uAspect", "uMouse", "uReveal", "uTime", "uRadius"] as const;
    const u = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)])) as Record<(typeof names)[number], WebGLUniformLocation | null>;

    const upload = (s: Slot, source: TexImageSource, aspect: number) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      s.tex = t;
      s.aspect = aspect;
    };
    const pending = new WeakSet<Slot>();
    const prepare = () =>
      slots.forEach((s) => {
        if (s.tex || pending.has(s)) return;
        pending.add(s); // évite un double chargement
        if (s.src) {
          const img = new Image();
          img.decoding = "async";
          img.onload = () => upload(s, img, img.naturalWidth / img.naturalHeight);
          img.onerror = () => upload(s, placeholder(s.label, s.code), 1.6);
          img.src = s.src;
        } else {
          document.fonts.ready.then(() => upload(s, placeholder(s.label, s.code), 1.6));
        }
      });
    notify = prepare;
    prepare();

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();
    let time = 0;
    let vel = 0;
    let lastY = window.scrollY;
    let lastWave = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const W = window.innerWidth;
      const H = window.innerHeight;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      const y = window.scrollY;
      const target = reduced ? 0 : Math.max(-1, Math.min(1, (y - lastY) / 60));
      lastY = y;
      vel += (target - vel) * (1 - Math.exp(-8 * dt));

      // poussière d'abord : les vignettes passent devant
      if (nlive.dust > 0.01 && !nlive.suspend) {
        gl.useProgram(dprog);
        gl.bindVertexArray(dvao);
        gl.uniform2f(du.uView, W, H);
        gl.uniform1f(du.uTime, time);
        gl.uniform2f(du.uMouse, mouse.x, mouse.y);
        gl.uniform1f(du.uScroll, y);
        gl.uniform1f(du.uDpr, dpr);
        gl.uniform1f(du.uAmount, nlive.dust * (reduced ? 0.5 : 1));
        const c = 0.08 + 0.85 * nlive.invert; // grains clairs dans le noir, sombres dans le blanc
        gl.uniform3f(du.uColor, c, c, c);
        // dans le noir les grains s'additionnent à la lumière ; dans le blanc ils se posent
        if (nlive.invert > 0.5) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.POINTS, 0, COUNT);
      }
      /* ---- sculpture : se rassemble quand son emplacement est au centre ---- */
      if (sculptEl && !nlive.suspend) {
        const r = sculptEl.getBoundingClientRect();
        const off = Math.abs(r.top + r.height / 2 - H / 2) / H;
        const target = 1 - Math.min(1, Math.max(0, (off - 0.12) / 0.5));
        sculpt.form += (target - sculpt.form) * (1 - Math.exp(-(reduced ? 10 : 2.2) * dt));
        sculpt.yaw += ((reduced ? 0 : Math.sin(time * 0.25) * 0.55) + ((mouse.x / W) * 2 - 1) * 0.28 - sculpt.yaw) * (1 - Math.exp(-3 * dt));
        sculpt.pitch += ((-((mouse.y / H) * 2 - 1)) * 0.22 + 0.08 - sculpt.pitch) * (1 - Math.exp(-3 * dt));
        if (sculpt.form > 0.01 && r.bottom > -100 && r.top < H + 100) {
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          gl.useProgram(cprog);
          gl.bindVertexArray(cvao);
          gl.uniform2f(cu.uView, W, H);
          gl.uniform4f(cu.uRect, r.left, r.top, r.width, r.height);
          gl.uniform1f(cu.uForm, sculpt.form);
          gl.uniform1f(cu.uTime, time);
          gl.uniform2f(cu.uMouse, mouse.x, mouse.y);
          gl.uniform2f(cu.uRot, sculpt.yaw, sculpt.pitch);
          gl.uniform1f(cu.uDpr, dpr);
          gl.drawArrays(gl.POINTS, 0, SCOUNT);
          // filaments : régénérés par à-coups, comme des décharges
          if (!reduced && time > sculpt.nextBolt) {
            sculpt.nextBolt = time + 0.07 + Math.random() * 0.16;
            const base = r.top + r.height * 0.5 + Math.min(r.width, r.height) * 0.34;
            const pts = filaments(r.left + r.width / 2, base, r.width * 0.9);
            gl.bindBuffer(gl.ARRAY_BUFFER, lbuf);
            gl.bufferData(gl.ARRAY_BUFFER, pts, gl.DYNAMIC_DRAW);
            sculpt.lineCount = pts.length / 3;
          }
          if (sculpt.lineCount) {
            gl.useProgram(lprog);
            gl.bindVertexArray(lvao);
            gl.uniform2f(lu.view, W, H);
            gl.uniform1f(lu.alpha, sculpt.form * (0.75 + 0.25 * Math.random()));
            gl.drawArrays(gl.LINES, 0, sculpt.lineCount);
            gl.drawArrays(gl.LINES, 0, sculpt.lineCount); // deuxième passe : le trait brille
          }
        }
      }

      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);

      gl.uniform2f(u.uView, W, H);
      gl.uniform1f(u.uVel, vel);
      gl.uniform1f(u.uTime, time);
      slots.forEach((s) => {
        if (!s.tex) return;
        const r = s.el.getBoundingClientRect();
        if (r.bottom < -50 || r.top > H + 50 || r.width < 2) return;
        // révélée quand elle entre à l'écran, une seule fois
        if (r.top < H * 0.92) s.reveal = Math.min(1, s.reveal + dt * (reduced ? 10 : 0.9));
        s.hover += (s.hoverT - s.hover) * (1 - Math.exp(-(s.hoverT ? 6 : 4) * dt));
        gl.bindTexture(gl.TEXTURE_2D, s.tex);
        gl.uniform4f(u.uRect, r.left, r.top, r.width, r.height);
        gl.uniform1f(u.uAspect, s.aspect);
        gl.uniform1f(u.uHover, s.hover);
        gl.uniform2f(u.uMouse, s.mx, s.my);
        gl.uniform1f(u.uReveal, s.reveal);
        gl.uniform1f(u.uRadius, Math.min(20, r.width * 0.04));
        gl.drawArrays(gl.TRIANGLES, 0, N * N * 6);
      });
      /* ---- éclat : suit la souris avec un ressort, s'aligne sur le mouvement ---- */
      {
        let inZone = false;
        if (mouse.x > -9000 && nlive.invert > 0.5) {
          document.querySelectorAll("[data-prism]").forEach((z) => {
            const r = z.getBoundingClientRect();
            if (mouse.x >= r.left && mouse.x <= r.right && mouse.y >= r.top && mouse.y <= r.bottom) inZone = true;
          });
        }
        if (shard.x < -900) {
          shard.x = mouse.x;
          shard.y = mouse.y;
        }
        const k = 1 - Math.exp(-9 * dt);
        const dx = (mouse.x - shard.x) * k;
        const dy = (mouse.y - shard.y) * k;
        shard.x += dx;
        shard.y += dy;
        const speed = Math.hypot(dx, dy) / Math.max(dt, 1e-3);
        if (speed > 40) {
          // le grand axe se tourne vers la direction du mouvement, sans à-coup
          const target = Math.atan2(dy, dx);
          let d = target - shard.ang;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          shard.ang += d * (1 - Math.exp(-6 * dt));
        } else if (!reduced) shard.ang += dt * 0.35;
        shard.len += (Math.min(190, 82 + speed * 0.08) - shard.len) * (1 - Math.exp(-6 * dt));
        shard.alpha += ((inZone ? 1 : 0) - shard.alpha) * (1 - Math.exp(-5 * dt));
        if (shard.alpha > 0.01) {
          gl.useProgram(sprog);
          gl.bindVertexArray(svao);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          gl.uniform2f(su.uView, W, H);
          gl.uniform2f(su.uPos, shard.x, shard.y);
          gl.uniform1f(su.uAng, shard.ang);
          gl.uniform1f(su.uLen, shard.len);
          gl.uniform1f(su.uWid, 22);
          gl.uniform1f(su.uTime, time);
          gl.uniform1f(su.uAlpha, shard.alpha);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.useProgram(prog);
          gl.bindVertexArray(vao);
        }
      }

      nlive.velocity = Math.max(nlive.velocity, Math.abs(vel) * 0.6);
      if (Math.abs(vel - lastWave) > 0.002) {
        lastWave = vel;
        document.documentElement.style.setProperty("--wave", vel.toFixed(3));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      notify = null;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return <canvas ref={canvas} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[5] h-full w-full" />;
}
