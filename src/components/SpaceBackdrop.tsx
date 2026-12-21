"use client";

import { useEffect, useRef } from "react";

export function SpaceBackdrop({ paused, accent }: { paused: boolean; accent: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    let seed = 20261221;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };

    const particles = Array.from({ length: 90 }, () => ({
      x: rnd(),
      y: rnd(),
      r: 0.6 + rnd() * 1.8,
      vx: (rnd() - 0.5) * 0.00035,
      vy: (rnd() - 0.5) * 0.00028,
      phase: rnd() * Math.PI * 2,
    }));
    const streams = Array.from({ length: 7 }, () => ({
      x: rnd(),
      speed: 0.18 + rnd() * 0.35,
      len: 40 + rnd() * 90,
      offset: rnd(),
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#02040d");
      bg.addColorStop(0.55, "#050b1f");
      bg.addColorStop(1, "#030814");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 3; i++) {
        const nx = w * (0.25 + i * 0.25) + Math.sin(t * 0.15 + i) * 40;
        const ny = h * (0.22 + i * 0.18) + Math.cos(t * 0.12 + i) * 30;
        const neb = ctx.createRadialGradient(nx, ny, 10, nx, ny, w * 0.38);
        neb.addColorStop(0, i === 1 ? "rgba(167,139,250,0.16)" : "rgba(56,189,248,0.12)");
        neb.addColorStop(1, "rgba(2,4,13,0)");
        ctx.fillStyle = neb;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.lineWidth = 1;
      const gap = 42;
      const drift = (t * 12) % gap;
      for (let x = -gap; x < w + gap; x += gap) {
        ctx.beginPath();
        ctx.moveTo(x + drift, 0);
        ctx.lineTo(x + drift + h * 0.18, h);
        ctx.stroke();
      }
      for (let y = -gap; y < h + gap; y += gap) {
        ctx.beginPath();
        ctx.moveTo(0, y + drift * 0.4);
        ctx.lineTo(w, y + drift * 0.4);
        ctx.stroke();
      }

      for (let i = 0; i < 28; i++) {
        const ax = ((i * 97) % 100) / 100 * w;
        const ay = ((i * 53) % 100) / 100 * h;
        const bx = (((i * 41) + 30) % 100) / 100 * w;
        const by = (((i * 67) + 12) % 100) / 100 * h;
        ctx.strokeStyle = "rgba(167, 139, 250, 0.08)";
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }

      const cx = w * 0.5;
      const cy = h * 0.42;
      for (let ring = 0; ring < 3; ring++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * (0.08 + ring * 0.04) * (ring % 2 === 0 ? 1 : -1));
        ctx.strokeStyle = ring === 1 ? "rgba(167,139,250,0.22)" : "rgba(56,189,248,0.18)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 120 + ring * 70, 46 + ring * 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        const px = Math.cos(t * 0.8 + ring) * (120 + ring * 70);
        const py = Math.sin(t * 0.8 + ring) * (46 + ring * 22);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const radar = (t * 0.35) % (Math.PI * 2);
      ctx.save();
      ctx.translate(w * 0.86, h * 0.18);
      ctx.strokeStyle = "rgba(56,189,248,0.18)";
      ctx.beginPath();
      ctx.arc(0, 0, 70, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 70, radar, radar + 0.5);
      ctx.closePath();
      ctx.fillStyle = "rgba(56,189,248,0.08)";
      ctx.fill();
      ctx.restore();

      for (const p of particles) {
        p.x = (p.x + p.vx + 1) % 1;
        p.y = (p.y + p.vy + 1) % 1;
        const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.6 + p.phase));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#dbeafe";
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const stream of streams) {
        const y = ((t * stream.speed + stream.offset) % 1.2) * h - 40;
        const x = stream.x * w;
        const grad = ctx.createLinearGradient(x, y, x, y + stream.len);
        grad.addColorStop(0, "rgba(186,230,253,0)");
        grad.addColorStop(1, "rgba(186,230,253,0.55)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + stream.len);
        ctx.stroke();
      }

      const shoot = (t * 0.18) % 1;
      if (shoot < 0.16) {
        const prog = shoot / 0.16;
        const sx = w * (0.92 - prog * 0.5);
        const sy = h * (0.08 + prog * 0.2);
        const grad = ctx.createLinearGradient(sx, sy, sx + 80, sy - 28);
        grad.addColorStop(0, "rgba(186,230,253,0.9)");
        grad.addColorStop(1, "rgba(186,230,253,0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 80, sy - 28);
        ctx.stroke();
      }

      if (!paused) {
        t += 0.016;
        raf = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [paused, accent]);

  return <canvas ref={canvasRef} className="space-canvas" />;
}
