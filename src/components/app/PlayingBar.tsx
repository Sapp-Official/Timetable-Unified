"use client";

import { RotateCcw, SkipForward, X } from "lucide-react";
import { useSimulation } from "@/lib/client/simulation";
import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";
import { usePlay } from "./playing";
import "./playing.css";

/** Says that none of this is real, for as long as it isn't. */
export const PlayingBar = () => {
  const simulation = useSimulation();
  const { play, stop } = usePlay();
  if (!simulation) return null;
  const { scene, scenes } = simulation;
  const next = scenes[(scenes.indexOf(scene) + 1) % scenes.length];
  return (
    <div className="playing" role="region" aria-label="Playing a surprise">
      <div className="min-w-0 flex-1 py-1">
        <p className="truncate font-medium">{scene.name}</p>
        <p className="text-small text-pretty text-fg-2">{scene.tip ?? "Pretend. Only you can see it, and nothing’s saved."}</p>
      </div>
      <IconButton label="Play again" onClick={() => play(scene, scenes)}><RotateCcw size={17} /></IconButton>
      <IconButton label={`Next: ${next.name}`} onClick={() => play(next, scenes)}><SkipForward size={17} /></IconButton>
      <Button size="sm" variant="primary" icon={<X size={15} />} onClick={stop} className="ml-1">Stop</Button>
    </div>
  );
};
