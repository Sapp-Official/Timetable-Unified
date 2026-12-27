/** This device asks for less movement. Everything that's only there to be nice doesn't happen at all. */
export const wantsLess = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
