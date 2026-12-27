import { store } from "@/lib/client/app";
import { easeRing, pullRing, releaseRing } from "../ring/spin";

/**
 * Pulling Today down on a phone. The page comes with the finger, the ring winds back, and letting go far enough down spins it
 * round while the app checks for anything new. Written straight to the page, so it keeps up with the finger.
 */
const FAR_ENOUGH = 92;
/** How far the page follows, at most. It gets heavier the further it goes. */
const GIVE = 104;
const RESTS_AT = 40;
const BACK = "transform 420ms cubic-bezier(0.2, 0.8, 0.2, 1)";

const buzz = () => { if ("vibrate" in navigator) navigator.vibrate(8); };
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const createPull = (page: HTMLElement, words: HTMLElement) => {
  let ready = false;
  let busy = false;
  let gone = false;

  const place = (y: number, how = "none") => {
    page.style.transition = how;
    page.style.transform = y ? `translateY(${y.toFixed(1)}px)` : "";
  };
  const say = (text: string) => { if (words.textContent !== text) words.textContent = text; };

  return {
    busy: () => busy,
    move: (by: number) => {
      const y = GIVE * (1 - Math.exp(-Math.max(0, by) / 120));
      place(y);
      words.style.opacity = String(Math.min(1, Math.max(0, (y - 14) / 22)));
      pullRing(Math.min(1, by / 130));
      const now = by >= FAR_ENOUGH;
      if (now !== ready) {
        ready = now;
        if (now) buzz();
      }
      say(ready ? "Let go to refresh" : "Pull to refresh");
    },
    end: async () => {
      if (!ready) {
        easeRing();
        place(0, BACK);
        words.style.opacity = "0";
        return;
      }
      ready = false;
      busy = true;
      releaseRing();
      place(RESTS_AT, BACK);
      say("Checking");
      await Promise.all([store.refresh(), pause(900)]);
      if (gone) return;
      say(store.get().offline ? "You’re offline" : "Up to date");
      await pause(850);
      busy = false;
      if (gone) return;
      place(0, BACK);
      words.style.opacity = "0";
    },
    destroy: () => {
      gone = true;
      easeRing();
      place(0);
    },
  };
};

type Pull = ReturnType<typeof createPull>;
let current: Pull | null = null;

/** Not on something that's dragged itself, or typed in. */
const ELSEWHERE = '.dial__track, .bee, .pet, [role="slider"], input, textarea, select, dialog, [data-no-pull]';

/** Watches for it for as long as the page is up. */
export const watchPull = (page: HTMLElement, words: HTMLElement) => {
  const pull = createPull(page, words);
  current = pull;
  let from: { x: number; y: number; on: boolean } | null = null;

  const start = (event: TouchEvent) => {
    from = null;
    if (event.touches.length > 1 || window.scrollY > 0 || pull.busy()) return;
    if (event.target instanceof Element && event.target.closest(ELSEWHERE)) return;
    from = { x: event.touches[0].clientX, y: event.touches[0].clientY, on: false };
  };
  const move = (event: TouchEvent) => {
    if (!from) return;
    const [x, y] = [event.touches[0].clientX - from.x, event.touches[0].clientY - from.y];
    if (!from.on) {
      if (y < -4 || Math.abs(x) > Math.max(10, y)) return void (from = null);
      if (y < 10) return;
      from.on = true;
      from.y += 10;
    }
    if (event.cancelable) event.preventDefault();
    pull.move(event.touches[0].clientY - from.y);
  };
  const end = () => {
    if (from?.on) void pull.end();
    from = null;
  };
  page.addEventListener("touchstart", start, { passive: true });
  // It has to be able to stop the page scrolling, or a phone would bounce or reload it as well.
  page.addEventListener("touchmove", move, { passive: false });
  page.addEventListener("touchend", end);
  page.addEventListener("touchcancel", end);
  return () => {
    page.removeEventListener("touchstart", start);
    page.removeEventListener("touchmove", move);
    page.removeEventListener("touchend", end);
    page.removeEventListener("touchcancel", end);
    pull.destroy();
    if (current === pull) current = null;
  };
};

/** The same thing without a finger, for playing it from Admin. */
export const pullByItself = () => {
  const pull = current;
  if (!pull || pull.busy()) return;
  const began = performance.now();
  const step = (now: number) => {
    if (current !== pull) return;
    const x = Math.min(1, (now - began) / 1100);
    pull.move(150 * (1 - (1 - x) ** 2.4));
    if (x < 1) requestAnimationFrame(step);
    else setTimeout(() => { if (current === pull) void pull.end(); }, 260);
  };
  requestAnimationFrame(step);
};
