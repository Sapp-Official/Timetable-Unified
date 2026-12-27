import { wantsLess } from "./motion";
import { applyLook, resolveTheme } from "./theme-script";

/**
 * Changing between light and dark. The new theme spreads out from wherever was pressed, over the top of the old one. Browsers
 * that can't do that just change.
 */

const LENGTH = 520;
/** The first look only confirms what the page opened with, or catches up with another device. Nobody pressed anything. */
let opened = false;
/** The last thing anyone pressed, which is what the new theme comes out of. */
let from: { x: number; y: number; at: number } | null = null;

export const watchPresses = () => {
  const note = (event: PointerEvent) => { from = { x: event.clientX, y: event.clientY, at: performance.now() }; };
  window.addEventListener("pointerdown", note, { capture: true, passive: true });
  return () => window.removeEventListener("pointerdown", note, { capture: true });
};
export const spreadFrom = (element: Element) => {
  const box = element.getBoundingClientRect();
  from = { x: box.left + box.width / 2, y: box.top + box.height / 2, at: performance.now() };
};

const origin = () => {
  // A press from a while ago isn't what did it. A key was, so it comes from whatever has the focus.
  if (from && performance.now() - from.at < 1500) return from;
  const focused = document.activeElement;
  if (focused && focused !== document.body) {
    const box = focused.getBoundingClientRect();
    if (box.width) return { x: box.left + Math.min(box.width / 2, 40), y: box.top + box.height / 2 };
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
};

/** Puts a look on the page, spreading it if it changes the theme. */
export const changeLook = (look: Parameters<typeof applyLook>[0]) => {
  const root = document.documentElement;
  const same = !opened || root.dataset.theme === resolveTheme(look.theme);
  opened = true;
  if (same || document.hidden || wantsLess() || !document.startViewTransition || "spreading" in root.dataset) return applyLook(look);
  const { x, y } = origin();
  const reach = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.dataset.spreading = "";
  const done = () => { delete root.dataset.spreading; };
  try {
    const change = document.startViewTransition(() => applyLook(look));
    change.ready.then(() => root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
      { duration: LENGTH, easing: "cubic-bezier(0.35, 0.1, 0.25, 1)", pseudoElement: "::view-transition-new(root)", fill: "both" },
    )).catch(() => {});
    change.finished.then(done, done);
  } catch {
    done();
    applyLook(look);
  }
};
