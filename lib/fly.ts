"use client";

/** Visible element carrying data-fly-target, preferring the mannequin stage over the mobile button. */
function findTarget(): HTMLElement | null {
  for (const name of ["stage", "fab"]) {
    const els = document.querySelectorAll<HTMLElement>(`[data-fly-target="${name}"]`);
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden") return el;
    }
  }
  return null;
}

/**
 * Animate a small copy of `source` (a product image) along an arc into the mannequin.
 * Respects prefers-reduced-motion.
 */
export function flyToMannequin(source: HTMLElement | null | undefined, src: string) {
  if (typeof window === "undefined" || !source) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Wait two frames so a panel that just opened has been laid out.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const target = findTarget();
      if (!target) return;
      const from = source.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      const size = Math.min(from.width, from.height, 160);

      const ghost = document.createElement("img");
      ghost.src = src;
      ghost.alt = "";
      Object.assign(ghost.style, {
        position: "fixed",
        left: `${from.left + from.width / 2 - size / 2}px`,
        top: `${from.top + from.height / 2 - size / 2}px`,
        width: `${size}px`,
        height: `${size}px`,
        objectFit: "cover",
        borderRadius: "18px",
        zIndex: "100",
        pointerEvents: "none",
        boxShadow: "0 20px 50px -10px rgba(0,0,0,.6), 0 0 0 2px var(--accent)",
        willChange: "transform, opacity",
      } satisfies Partial<CSSStyleDeclaration>);
      document.body.appendChild(ghost);

      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height * 0.42 - (from.top + from.height / 2);
      const lift = Math.min(160, Math.abs(dx) * 0.25 + 60);

      const anim = ghost.animate(
        [
          { transform: "translate(0,0) scale(1) rotate(0deg)", opacity: 1 },
          { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - lift}px) scale(0.7) rotate(-8deg)`, opacity: 1, offset: 0.5 },
          { transform: `translate(${dx}px, ${dy}px) scale(0.18) rotate(0deg)`, opacity: 0.2 },
        ],
        { duration: 780, easing: "cubic-bezier(.45,.05,.3,1)", fill: "forwards" },
      );
      anim.onfinish = () => {
        ghost.remove();
        target.animate(
          [{ transform: "scale(1)" }, { transform: "scale(1.035)" }, { transform: "scale(1)" }],
          { duration: 320, easing: "ease-out" },
        );
      };
    }),
  );
}
