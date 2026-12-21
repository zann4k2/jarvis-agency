"use client";

import { useEffect, useRef } from "react";

const HEX_CHARS = "0123456789ABCDEF∑∆Ωπ⚡◈▲▼";

export function CyberBackdrop({ paused, accent }: { paused: boolean; accent: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const colWidth = 28;
    let cols = Math.ceil(w / colWidth);
    let drops = Array.from({ length: cols }, () => Math.random() * (h / 18));
    let speeds = Array.from({ length: cols }, () => 0.16 + Math.random() * 0.34);

    const stars = Array.from({ length: 48 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.7 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * 0.18,
      vy: (Math.random() - 0.5) * 0.18,
      a: 0.18 + Math.random() * 0.35,
    }));

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      cols = Math.ceil(w / colWidth);
      drops = Array.from({ length: cols }, () => Math.random() * (h / 18));
      speeds = Array.from({ length: cols }, () => 0.16 + Math.random() * 0.34);
    };
    window.addEventListener("resize", onResize);

    let frame = 0;
    const draw = () => {
      frame++;
      // Deep space clear
      ctx.fillStyle = "rgba(3, 6, 18, 0.28)";
      ctx.fillRect(0, 0, w, h);

      // Perspective neural grid at bottom
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.055;
      ctx.lineWidth = 1;
      const horizon = h * 0.58;
      const offset = (frame * 0.45) % 44;
      for (let y = horizon; y < h; y += 28) {
        const yy = y + (offset * ((y - horizon) / (h - horizon)));
        ctx.beginPath();
        ctx.moveTo(0, yy);
        ctx.lineTo(w, yy);
        ctx.stroke();
      }
      const centerX = w / 2;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(centerX + i * 36, horizon);
        ctx.lineTo(centerX + i * 190, h);
        ctx.stroke();
      }
      ctx.restore();

      // Subtle Matrix/Hex packet rain
      ctx.save();
      ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
      for (let i = 0; i < cols; i++) {
        if (i % 2 !== 0) continue; // keep airy and uncluttered
        const ch = HEX_CHARS[(frame + i * 7) % HEX_CHARS.length];
        const x = i * colWidth + 6;
        const y = drops[i] * 18;
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.14;
        ctx.fillText(ch, x, y);
        ctx.globalAlpha = 0.05;
        ctx.fillText(HEX_CHARS[(frame + i * 3 + 5) % HEX_CHARS.length], x, y - 18);

        if (!paused) {
          drops[i] += speeds[i];
          if (y > h + 24 && Math.random() > 0.96) {
            drops[i] = -Math.random() * 12;
          }
        }
      }
      ctx.restore();

      // Floating orbital nodes
      ctx.save();
      for (const s of stars) {
        if (!paused) {
          s.x = (s.x + s.vx + w) % w;
          s.y = (s.y + s.vy + h) % h;
        }
        ctx.fillStyle = accent;
        ctx.globalAlpha = s.a;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (!paused) {
        raf = requestAnimationFrame(draw);
      }
    };

    // Initial fill
    ctx.fillStyle = "#030612";
    ctx.fillRect(0, 0, w, h);
    draw();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [paused, accent]);

  return (
    <>
      <canvas ref={ref} className="cyber-canvas" aria-hidden />
      <div className="crt-scanlines" aria-hidden />
    </>
  );
}
