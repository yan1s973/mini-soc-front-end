"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * Téléphone en volume : coque en métal sombre biseautée, écran (la capture),
 * vitre vernie avec un reflet qui balaie la surface selon l'angle, dos mat
 * avec module photo. Glisser pour le faire tourner (on peut voir le dos) ;
 * il revient de lui-même face à nous, avec inertie. Ne rend que visible.
 */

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

/** Plaque arrondie dont les UV couvrent exactement 0-1. */
function plate(w: number, h: number, r: number) {
  const g = new THREE.ShapeGeometry(roundedRect(w, h, r), 12);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  uv.needsUpdate = true;
  return g;
}

const SHEEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SHEEN_FRAG = /* glsl */ `
varying vec2 vUv;
uniform float uPhase;
void main() {
  float t = (vUv.x * 0.7 + vUv.y * 0.5) - uPhase;
  float band = exp(-pow(t / 0.09, 2.0)) * 0.16 + exp(-pow((t - 0.2) / 0.025, 2.0)) * 0.08;
  // bord de la vitre légèrement plus lumineux
  vec2 e = min(vUv, 1.0 - vUv);
  float rim = smoothstep(0.02, 0.0, min(e.x, e.y * 0.55)) * 0.12;
  gl_FragColor = vec4(vec3(1.0), band + rim);
}`;

function backLabel() {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 256;
  const g = cv.getContext("2d")!;
  g.fillStyle = "rgba(255,255,255,0.5)";
  g.textAlign = "center";
  g.font = '300 92px "Archivo Variable", sans-serif';
  g.fillText("YANIS", 256, 140);
  g.font = '400 26px "IBM Plex Mono", monospace';
  g.fillStyle = "rgba(255,255,255,0.32)";
  g.fillText("@yns_web", 256, 196);
  return cv;
}

export function PhoneViewer({ src }: { src: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      el.classList.add("no-gl");
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = "pan-y";

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.75;
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
    camera.position.set(0, 0, 8);
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(-3, 4, 5);
    scene.add(key);

    // proportions : écran au format de la capture (991 × 1815)
    const SW = 1.62;
    const SH = SW * (1815 / 991);
    const BEZ = 0.07;
    const W = SW + BEZ * 2;
    const H = SH + BEZ * 2;
    const R = 0.26;
    const DEPTH = 0.12;
    const BEV = 0.05;

    const group = new THREE.Group();
    scene.add(group);

    // coque
    const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(W - BEV * 2, H - BEV * 2, R - BEV), {
      depth: DEPTH,
      bevelEnabled: true,
      bevelThickness: BEV,
      bevelSize: BEV,
      bevelSegments: 8,
      curveSegments: 16,
    });
    bodyGeo.center();
    const frame = new THREE.MeshPhysicalMaterial({ color: 0x2a2a2c, metalness: 1, roughness: 0.28, clearcoat: 0.4 });
    group.add(new THREE.Mesh(bodyGeo, frame));
    const zFront = DEPTH / 2 + BEV;

    // dalle noire (bord d'écran)
    const black = new THREE.Mesh(plate(W - 0.02, H - 0.02, R - 0.01), new THREE.MeshBasicMaterial({ color: 0x050506 }));
    black.position.z = zFront + 0.001;
    group.add(black);

    // écran : la capture, non éclairée (elle émet sa propre lumière)
    const screenMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const screen = new THREE.Mesh(plate(SW, SH, R - BEZ), screenMat);
    screen.position.z = zFront + 0.002;
    group.add(screen);
    new THREE.TextureLoader().load(src, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      screenMat.map = t;
      screenMat.needsUpdate = true;
    });

    // vitre : reflets de l'environnement + bande lumineuse
    const glass = new THREE.Mesh(
      plate(W - 0.02, H - 0.02, R - 0.01),
      new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.12, clearcoat: 1, depthWrite: false }),
    );
    glass.position.z = zFront + 0.004;
    group.add(glass);
    const sheenMat = new THREE.ShaderMaterial({
      vertexShader: SHEEN_VERT,
      fragmentShader: SHEEN_FRAG,
      uniforms: { uPhase: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sheen = new THREE.Mesh(plate(W - 0.02, H - 0.02, R - 0.01), sheenMat);
    sheen.position.z = zFront + 0.005;
    group.add(sheen);

    // dos : verre dépoli, module photo, signature
    const backMat = new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.4 });
    const back = new THREE.Mesh(plate(W - 0.02, H - 0.02, R - 0.01), backMat);
    back.position.z = -zFront - 0.001;
    back.rotation.y = Math.PI;
    group.add(back);
    const camGeo = new THREE.ExtrudeGeometry(roundedRect(0.72, 0.72, 0.18), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 4 });
    const cam = new THREE.Mesh(camGeo, new THREE.MeshPhysicalMaterial({ color: 0x1c1c1f, roughness: 0.2, metalness: 0.6, clearcoat: 1 }));
    cam.rotation.y = Math.PI;
    cam.position.set(W / 2 - 0.52, H / 2 - 0.52, -zFront - 0.001);
    group.add(cam);
    const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x050507, roughness: 0.05, metalness: 0.2, clearcoat: 1 });
    const ringMat = new THREE.MeshPhysicalMaterial({ color: 0x9a9a9e, roughness: 0.2, metalness: 1 });
    [
      [-0.15, 0.15],
      [0.15, -0.15],
      [-0.15, -0.15],
    ].forEach(([x, y]) => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 32), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(cam.position.x + x, cam.position.y + y, -zFront - 0.07);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.085, 32), lensMat);
      lens.rotation.y = Math.PI;
      lens.position.set(cam.position.x + x, cam.position.y + y, -zFront - 0.096);
      group.add(ring, lens);
    });
    document.fonts.ready.then(() => {
      const t = new THREE.CanvasTexture(backLabel());
      t.colorSpace = THREE.SRGBColorSpace;
      const label = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
      label.rotation.y = Math.PI;
      label.position.set(0, -0.2, -zFront - 0.003);
      group.add(label);
    });

    // ombre douce
    const sh = document.createElement("canvas");
    sh.width = sh.height = 128;
    const sg = sh.getContext("2d")!;
    const rg = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, "rgba(0,0,0,0.6)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    sg.fillStyle = rg;
    sg.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.8),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -H / 2 - 0.35;
    scene.add(shadow);

    /* ---- interaction ---- */
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const st = { yaw: -0.35, pitch: 0, vy: 0, vp: 0, drag: false, lx: 0, ly: 0, hx: 0, hy: 0 };
    const dom = renderer.domElement;
    const down = (e: PointerEvent) => {
      st.drag = true;
      st.lx = e.clientX;
      st.ly = e.clientY;
      dom.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const r = dom.getBoundingClientRect();
      st.hx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      st.hy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      if (!st.drag) return;
      st.vy = (e.clientX - st.lx) * 0.012;
      st.vp = (e.clientY - st.ly) * 0.008;
      st.yaw += st.vy;
      st.pitch = Math.max(-0.9, Math.min(0.9, st.pitch + st.vp));
      st.lx = e.clientX;
      st.ly = e.clientY;
    };
    const up = () => (st.drag = false);
    dom.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);

    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h, false);
      dom.style.width = "100%";
      dom.style.height = "100%";
      camera.aspect = w / h;
      // le téléphone tient en hauteur comme en largeur
      const fitH = (H * 1.25) / (2 * Math.tan((camera.fov * Math.PI) / 360));
      camera.position.z = Math.max(fitH, (fitH * 0.62) / Math.min(1, camera.aspect));
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: "100px" });
    io.observe(el);

    let raf = 0;
    let last = performance.now();
    let time = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      time += dt;
      if (!st.drag) {
        st.yaw += st.vy;
        st.vy *= Math.exp(-3.5 * dt);
        const restYaw = Math.round(st.yaw / (Math.PI * 2)) * Math.PI * 2 - 0.28 + (reduced ? 0 : Math.sin(time * 0.45) * 0.14) + st.hx * 0.22;
        const restPitch = (reduced ? 0 : Math.sin(time * 0.33) * 0.05) + st.hy * 0.14;
        if (Math.abs(st.vy) < 0.004) st.yaw += (restYaw - st.yaw) * (1 - Math.exp(-2.4 * dt));
        st.pitch += (restPitch - st.pitch) * (1 - Math.exp(-2.4 * dt));
      }
      group.rotation.set(st.pitch, st.yaw, reduced ? 0 : Math.sin(time * 0.5) * 0.02);
      group.position.y = reduced ? 0 : Math.sin(time * 0.8) * 0.06;
      shadow.scale.setScalar(1 - group.position.y * 0.5);
      sheenMat.uniforms.uPhase.value = 0.55 + Math.sin(group.rotation.y) * 0.9 + group.rotation.x * 0.5;
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      dom.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      renderer.dispose();
      pmrem.dispose();
      el.removeChild(dom);
    };
  }, [src]);

  return <div ref={host} className="relative h-full w-full cursor-grab active:cursor-grabbing" data-cursor="Tourner" />;
}
