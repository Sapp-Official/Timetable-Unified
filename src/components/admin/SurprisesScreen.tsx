"use client";

import { Play } from "lucide-react";
import type { Scene } from "@/lib/client/simulation";
import { usePlay } from "../app/playing";
import { Button } from "../ui/Button";
import { PageHeader, Section } from "../ui/Page";
import { useMedia } from "../ui/useMedia";
import { ANIMATIONS, EARLIER, PETS, SCENES, SURPRISES } from "./scenes";

const List = ({ scenes }: { scenes: Scene[] }) => {
  const { play } = usePlay();
  return (
    <ul className="scenes">
      {scenes.map((scene) => (
        <li key={scene.id} className="scenes__row">
          <span className="min-w-0">
            <span className="block font-medium">{scene.name}</span>
            <span className="block text-small text-pretty text-fg-2">{scene.when}</span>
          </span>
          <Button size="sm" icon={<Play size={14} />} aria-label={`Play ${scene.name}`} onClick={() => play(scene, SCENES)}>Play</Button>
        </li>
      ))}
    </ul>
  );
};

/** Plays the things that would otherwise take a year to see. */
export const SurprisesScreen = () => {
  const less = useMedia("(prefers-reduced-motion: reduce)");
  return (
    <>
      <PageHeader className="mb-8 max-md:mb-5" title="Surprises" subtitle="Play any of them now, without waiting for the day" />
      <div className="max-w-[56rem]">
        <p className="mb-8 max-w-[38rem] text-pretty text-fg-2">
          It opens the real page with a pretend student and a pretend time. Only you can see it, nothing’s saved, and Stop brings you back here.
        </p>
        {less && <p className="mb-8 max-w-[38rem] rounded-block bg-wash px-4 py-3 text-pretty">This device asks for less movement, so most of these won’t play on it. That’s how it is for students with the same setting.</p>}
        <Section title="Little surprises" description="Found, not announced. Students aren’t told about any of these."><List scenes={SURPRISES} /></Section>
        <Section title="The ring pet" description="Off for everyone. Students turn it on in Settings, or by searching for “pet”."><List scenes={PETS} /></Section>
        <Section title="Animations" description="What moves when something changes."><List scenes={ANIMATIONS} /></Section>
        <Section title="Already there"><List scenes={EARLIER} /></Section>
      </div>
    </>
  );
};
