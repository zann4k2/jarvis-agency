"use client";

import { useEffect, useRef } from "react";
import { CITIES, type CityWeather } from "@/lib/market";

export function EarthGlobe({ selected, paused }: { selected: CityWeather; paused: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let rot = (-selected.lon * Math.PI) / 180;

    const draw = () => {
      const w = 260;
      const h = 200;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const r = 78;

      const glow = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 1.28);
      glow.addColorStop(0, "rgba(56, 189, 248, 0.28)");
      glow.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.28, 0, Math.PI * 2);
      ctx.fill();

      const ocean = ctx.createRadialGradient(cx - 24, cy - 22, 10, cx, cy, r);
      ocean.addColorStop(0, "#1d4ed8");
      ocean.addColorStop(0.55, "#0f2966");
      ocean.addColorStop(1, "#040d26");
      ctx.fillStyle = ocean;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = "rgba(52, 211, 153, 0.28)";
      const land = [
        [0.18, -0.12, 0.22, 0.16],
        [-0.28, 0.08, 0.18, 0.22],
        [0.32, 0.22, 0.16, 0.12],
        [-0.05, -0.28, 0.2, 0.1],
      ];
      for (const [lx, ly, lw, lh] of land) {
        const x = cx + Math.sin(rot + lx * 4) * r * 0.55;
        ctx.beginPath();
        ctx.ellipse(x, cy + ly * r, lw * r, lh * r, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
      ctx.lineWidth = 0.8;
      for (let lat = -60; lat <= 60; lat += 30) {
        const y = cy - Math.sin((lat * Math.PI) / 180) * r;
        const rx = Math.cos((lat * Math.PI) / 180) * r;
        ctx.beginPath();
        ctx.ellipse(cx, y, rx, rx * 0.14, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let lon = 0; lon < 180; lon += 30) {
        const ang = (lon * Math.PI) / 180 + rot;
        const rx = Math.abs(Math.cos(ang)) * r;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.max(1, rx), r, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const night = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
      night.addColorStop(0, "rgba(2, 6, 23, 0)");
      night.addColorStop(0.62, "rgba(2, 6, 23, 0.12)");
      night.addColorStop(1, "rgba(2, 6, 23, 0.68)");
      ctx.fillStyle = night;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      for (const city of CITIES) {
        const latRad = (city.lat * Math.PI) / 180;
        const lonRad = (city.lon * Math.PI) / 180 + rot;
        const z = Math.cos(latRad) * Math.cos(lonRad);
        if (z < -0.1) continue;
        const px = cx + Math.cos(latRad) * Math.sin(lonRad) * r;
        const py = cy - Math.sin(latRad) * r;
        const isSel = city.city === selected.city;
        ctx.fillStyle = isSel ? "#fbbf24" : "#38bdf8";
        ctx.beginPath();
        ctx.arc(px, py, isSel ? 4.5 : 2.4, 0, Math.PI * 2);
        ctx.fill();
        if (isSel) {
          ctx.font = "600 9px ui-monospace, monospace";
          ctx.fillStyle = "#e9eefc";
          ctx.fillText(city.city, px + 6, py + 3);
        }
      }
      ctx.restore();

      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      if (!paused) {
        rot += 0.0032;
        raf = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => window.cancelAnimationFrame(raf);
  }, [selected, paused]);

  return <canvas ref={ref} style={{ width: 260, height: 200, display: "block", margin: "0 auto" }} />;
}
