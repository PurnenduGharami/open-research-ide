"use client";

import { useRef } from "react";

export function PaneDivider({ side, width, onResize }: {
  side: "left" | "right";
  width: number;
  onResize: (width: number) => void;
}) {
  const start = useRef(0);
  const left = side === "left";
  const min = left ? 205 : 292;
  const max = left ? 340 : 480;
  const resize = (next: number) => onResize(Math.max(min, Math.min(next, max)));
  const sign = left ? 1 : -1;
  return (
    <div className={`pane-divider pane-divider--${side}`}
      role="separator" tabIndex={0} aria-orientation="vertical"
      aria-label={left ? "Sidebar width" : "Assistant and inspector width"}
      aria-valuemin={min} aria-valuemax={max} aria-valuenow={width}
      title="Drag to resize · Double-click to reset"
      onDoubleClick={() => resize(left ? 236 : 338)}
      onKeyDown={e => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          resize(width + sign * (e.key === "ArrowLeft" ? -12 : 12));
        }
      }}
      onPointerDown={e => {
        if (e.button !== 0) return;
        e.preventDefault();
        start.current = width - sign * e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
        document.documentElement.classList.add("pane-resizing");
      }}
      onPointerMove={e => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) resize(Math.round(start.current + sign * e.clientX));
      }}
      onLostPointerCapture={() => document.documentElement.classList.remove("pane-resizing")}
    />
  );
}
