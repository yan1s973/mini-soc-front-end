"use client";

import { useEffect, useRef } from "react";

/**
 * Champ de formes en physique (2D). Elles tombent quand la section
 * apparaît, s'empilent au sol, et la souris les bouscule. Collisions
 * approximées par des cercles, résolution par séparation + impulsion.
 */

type Kind = 0 | 1 | 2 | 3 | 4 | 5; // rond, anneau, carré, triangle, étoile, croix

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  a: number;
  va: number;
  kind: Kind;
  shade: number;
  outline: boolean;
}

export function ShapesField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = matchMedia("(pointer: coarse)").matches;
    let W = 0;
    let H = 0;
    let dpr = 1;
    const bodies: Body[] = [];
    let started = false;
    let spawned = 0;
    const mouse = { x: -9999, y: -9999, vx: 0, vy: 0, px: -9999, py: -9999 };

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    const TOTAL = coarse ? 30 : Math.round(Math.min(70, W / 24));
    const spawn = () => {
      const unit = Math.max(13, Math.min(24, W / 62));
      const r = unit * (0.55 + Math.random() * 0.9);
      bodies.push({
        x: r + Math.random() * (W - 2 * r),
        y: -r - Math.random() * H * 0.3,
        vx: (Math.random() - 0.5) * 60,
        vy: Math.random() * 80,
        r,
        a: Math.random() * Math.PI * 2,
        va: (Math.random() - 0.5) * 2,
        kind: Math.floor(Math.random() * 6) as Kind,
        shade: Math.random(),
        outline: Math.random() < 0.38,
      });
    };

    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (started = true)), { threshold: 0.3 });
    io.observe(cv);

    const local = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const move = (e: PointerEvent) => {
      const [x, y] = local(e);
      mouse.x = x;
      mouse.y = y;
    };
    window.addEventListener("pointermove", move, { passive: true });

    const draw = (b: Body) => {
      const c = Math.round(150 + b.shade * 105);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a);
      ctx.fillStyle = `rgb(${c},${c},${c})`;
      ctx.strokeStyle = `rgb(${c},${c},${c})`;
      ctx.lineWidth = Math.max(2, b.r * 0.2);
      const r = b.r * 0.92;
      ctx.beginPath();
      switch (b.kind) {
        case 0:
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          break;
        case 1:
          ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
          break;
        case 2:
          ctx.roundRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5, r * 0.12);
          break;
        case 3:
          for (let i = 0; i < 3; i++) {
            const t = (i / 3) * Math.PI * 2 - Math.PI / 2;
            ctx[i ? "lineTo" : "moveTo"](Math.cos(t) * r, Math.sin(t) * r);
          }
          ctx.closePath();
          break;
        case 4:
          for (let i = 0; i < 10; i++) {
            const t = (i / 10) * Math.PI * 2 - Math.PI / 2;
            const rr = i % 2 ? r * 0.45 : r;
            ctx[i ? "lineTo" : "moveTo"](Math.cos(t) * rr, Math.sin(t) * rr);
          }
          ctx.closePath();
          break;
        case 5: {
          const w = r * 0.32;
          ctx.rect(-r, -w, 2 * r, 2 * w);
          ctx.rect(-w, -r, 2 * w, 2 * r);
          break;
        }
      }
      if (b.kind === 1 || b.outline) ctx.stroke();
      else ctx.fill();
      ctx.restore();
    };

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const STEP = 1 / 120;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const visible = cv.getBoundingClientRect();
      const onScreen = visible.bottom > 0 && visible.top < window.innerHeight;
      if (started && onScreen) {
        // vitesse de la souris (pour la poussée)
        if (mouse.px > -9000) {
          mouse.vx = (mouse.x - mouse.px) / Math.max(dt, 1e-3);
          mouse.vy = (mouse.y - mouse.py) / Math.max(dt, 1e-3);
        }
        mouse.px = mouse.x;
        mouse.py = mouse.y;
        if (spawned < TOTAL) {
          const n = reduced ? TOTAL : Math.min(TOTAL - spawned, 3);
          for (let i = 0; i < n; i++) spawn();
          spawned += n;
        }
        acc += reduced ? STEP : dt;
        let steps = 0;
        while (acc >= STEP && steps < 4) {
          step(STEP);
          acc -= STEP;
          steps++;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        bodies.forEach(draw);
      }
      raf = requestAnimationFrame(loop);
    };

    const step = (h: number) => {
      const g = 1500;
      const floor = H;
      for (const b of bodies) {
        b.vy += g * h;
        // la souris pousse les formes proches dans le sens de son mouvement
        const dx = b.x - mouse.x;
        const dy = b.y - mouse.y;
        const d = Math.hypot(dx, dy);
        const R = 90 + b.r;
        if (d < R && d > 0.01) {
          const f = (1 - d / R) * 2600;
          b.vx += (dx / d) * f * h + mouse.vx * 0.05 * (1 - d / R);
          b.vy += (dy / d) * f * h + mouse.vy * 0.05 * (1 - d / R);
          b.va += (mouse.vx * 0.0015 - mouse.vy * 0.0008) * (1 - d / R);
        }
        b.x += b.vx * h;
        b.y += b.vy * h;
        b.a += b.va * h;
        b.vx *= 0.996;
        b.va *= 0.985;
        // sol et murs
        if (b.y > floor - b.r) {
          b.y = floor - b.r;
          if (b.vy > 0) b.vy *= -0.25;
          b.vx *= 0.92;
          b.va = b.va * 0.8 + (b.vx / b.r) * 0.2; // roule
        }
        if (b.x < b.r) {
          b.x = b.r;
          b.vx = Math.abs(b.vx) * 0.4;
        }
        if (b.x > W - b.r) {
          b.x = W - b.r;
          b.vx = -Math.abs(b.vx) * 0.4;
        }
      }
      // collisions (cercles)
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const min = a.r + b.r;
          if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 < 1e-6) continue;
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          const push = (min - d) * 0.5;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rv < 0) {
            const imp = -rv * 0.6;
            a.vx -= nx * imp;
            a.vy -= ny * imp;
            b.vx += nx * imp;
            b.vy += ny * imp;
          }
        }
      }
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}
