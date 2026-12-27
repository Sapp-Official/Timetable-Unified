import { wantsLess } from "@/lib/client/motion";
import "./throw-dots.css";

const DOTS = 11;

/** A few dots off the edge of something, in a subject's colour. They're gone in half a second, and nothing waits for them. */
export const throwDots = (from: Element, colour?: number) => {
  if (wantsLess()) return;
  const box = from.getBoundingClientRect();
  const host = document.createElement("div");
  host.className = "thrown";
  host.setAttribute("aria-hidden", "true");
  if (colour !== undefined) host.dataset.subject = String(colour);
  host.style.transform = `translate(${box.left + box.width / 2}px, ${box.top + box.height / 2}px)`;
  const turn = Math.random() * Math.PI * 2;
  let last: Animation | undefined;
  for (let i = 0; i < DOTS; i++) {
    const dot = document.createElement("span");
    const angle = turn + (i / DOTS) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
    const far = 19 + Math.random() * 17;
    const size = 0.55 + Math.random() * 0.6;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    host.append(dot);
    // Out quickly, slowing down, and falling a little as they go.
    last = dot.animate(
      [
        { transform: `translate(${x * 8}px, ${y * 8}px) scale(${size})`, opacity: 1, easing: "cubic-bezier(0.1, 0.7, 0.3, 1)" },
        { transform: `translate(${x * far}px, ${y * far}px) scale(${size})`, opacity: 1, offset: 0.55, easing: "ease-in" },
        { transform: `translate(${x * far * 1.08}px, ${y * far * 1.08 + 7}px) scale(0)`, opacity: 0.7 },
      ],
      { duration: 480 + Math.random() * 160, delay: 60, fill: "both" },
    );
  }
  // Above a dialog if there's one open, because a dialog is above everything else.
  (from.closest("dialog") ?? document.body).append(host);
  setTimeout(() => host.remove(), 760);
  return last;
};
