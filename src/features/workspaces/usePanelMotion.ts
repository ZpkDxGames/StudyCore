"use client";

import { useEffect, useRef } from "react";

/** Animate a changed view in place, without replacing its focusable descendants. */
export function usePanelMotion(value: string, axis: "month" | "detail") {
  const panel = useRef<HTMLDivElement>(null);
  const previous = useRef(value);
  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    const node = panel.current;
    if (from === value || !node?.animate) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches) return;
    const offset = axis === "month" ? `translateX(${from < value ? 14 : -14}px)` : "translateY(5px)";
    const animation = node.animate(
      [{ transform: offset, opacity: 0.7 }, { transform: "none", opacity: 1 }],
      { duration: axis === "month" ? 210 : 170, easing: "cubic-bezier(.2,.7,.2,1)" },
    );
    const cancel = () => animation.cancel();
    preference.addEventListener("change", cancel);
    return () => {
      cancel();
      preference.removeEventListener("change", cancel);
    };
  }, [value, axis]);
  return panel;
}
