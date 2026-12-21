"use client";

import type { ButtonHTMLAttributes, MouseEvent } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "solid" | "ghost" | "danger" | "ok" | "chip" | "kill";
  active?: boolean;
};

export function HudButton({ variant = "solid", active, className = "", onClick, children, ...rest }: Props) {
  const cls =
    variant === "chip"
      ? "chip cyber-btn" + (active ? " active" : "")
      : variant === "kill"
        ? "kill cyber-btn" + (active ? " armed" : "")
        : "hud-btn cyber-btn" +
          (variant === "ghost" ? " ghost" : variant === "danger" ? " danger" : variant === "ok" ? " ok" : "");

  const handle = (event: MouseEvent<HTMLButtonElement>) => {
    const target = event.currentTarget;
    const rect = target.getBoundingClientRect();
    const ripple = document.createElement("span");
    ripple.className = "ripple";
    const size = Math.max(rect.width, rect.height) * 1.15;
    ripple.style.width = ripple.style.height = size + "px";
    ripple.style.left = event.clientX - rect.left - size / 2 + "px";
    ripple.style.top = event.clientY - rect.top - size / 2 + "px";
    target.appendChild(ripple);
    window.setTimeout(() => ripple.remove(), 520);
    onClick?.(event);
  };

  return (
    <button type="button" className={cls + (className ? " " + className : "")} onClick={handle} {...rest}>
      <span className="cyber-sweep" aria-hidden />
      <span className="cyber-btn-label">{children}</span>
    </button>
  );
}
