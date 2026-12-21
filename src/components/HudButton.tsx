"use client";

import type { ButtonHTMLAttributes, MouseEvent } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "solid" | "ghost" | "danger" | "ok" | "chip" | "kill";
  active?: boolean;
};

export function HudButton({ variant = "solid", active, className = "", onClick, children, ...rest }: Props) {
  const cls =
    variant === "chip"
      ? "chip" + (active ? " active" : "")
      : variant === "kill"
        ? "kill" + (active ? " armed" : "")
        : "hud-btn" + (variant === "ghost" ? " ghost" : variant === "danger" ? " danger" : variant === "ok" ? " ok" : "");

  const handle = (event: MouseEvent<HTMLButtonElement>) => {
    const target = event.currentTarget;
    const rect = target.getBoundingClientRect();
    const ripple = document.createElement("span");
    ripple.className = "ripple";
    const size = Math.max(rect.width, rect.height);
    ripple.style.width = ripple.style.height = size + "px";
    ripple.style.left = event.clientX - rect.left - size / 2 + "px";
    ripple.style.top = event.clientY - rect.top - size / 2 + "px";
    target.appendChild(ripple);
    window.setTimeout(() => ripple.remove(), 560);
    onClick?.(event);
  };

  return (
    <button type="button" className={cls + (className ? " " + className : "")} onClick={handle} {...rest}>
      {children}
    </button>
  );
}
