"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { realBundle } from "@/lib/client/app";
import { arrive, play, stopPlaying, stopSoon, useRun, useSimulation, type Scene } from "@/lib/client/simulation";
import { dropScrub } from "../ring/scrub";
import { backToNow } from "./ui-state";

/** Playing a surprise from Admin, on the page it belongs to. */

export const FROM = "/admin/surprises";
const STAGES: string[] = ["/today", "/week", "/tasks"] satisfies Scene["path"][];

/** For the shell: starts the scene when its page is up, and ends it when they go somewhere it doesn't cover. */
export const usePlaying = () => {
  const simulation = useSimulation();
  const run = useRun();
  const path = usePathname();
  useEffect(() => {
    if (!simulation) return;
    const { arrived, scene } = simulation;
    if (!arrived && path === scene.path) {
      window.scrollTo(0, 0);
      arrive();
    } else if (!STAGES.includes(path) && (arrived || path !== FROM)) stopPlaying();
  }, [simulation, path]);
  return { playing: simulation !== null, run };
};

export const usePlay = () => {
  const router = useRouter();
  const path = usePathname();
  return {
    play: (scene: Scene, scenes: Scene[]) => {
      const real = realBundle();
      if (!real) return;
      dropScrub();
      backToNow();
      if (path === scene.path) window.scrollTo(0, 0);
      play(scene, scenes, real, path);
      if (path !== scene.path) router.push(scene.path);
    },
    /** Going back is what ends it, so nobody sees their real day flash past on the way. */
    stop: () => {
      router.push(FROM);
      stopSoon();
    },
  };
};
