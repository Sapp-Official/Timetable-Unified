"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { patchPrefs, usePrefs } from "@/lib/client/app";
import { Input } from "../ui/Field";
import { Row } from "../ui/Page";
import { drawPet, REST, type PetKind } from "./draw";
import "./pet.css";

const KINDS: { id: PetKind; label: string }[] = [{ id: "bunny", label: "Bunny" }, { id: "cat", label: "Cat" }, { id: "bear", label: "Bear" }, { id: "sprout", label: "Sprout" }];

const useTheme = () =>
  useSyncExternalStore(
    (tell) => { const watch = new MutationObserver(tell); watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => watch.disconnect(); },
    () => document.documentElement.dataset.theme,
    () => "dark",
  );

const Portrait = ({ kind, chosen }: { kind: PetKind; chosen: boolean }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const paper = useTheme() === "light";
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 96, 96);
    ctx.translate(48, 82);
    drawPet(ctx, 20, { ...REST, ears: chosen ? 0.6 : 0, blush: chosen ? 0.8 : 0.35 }, { kind, paper }, { eyes: chosen ? "happy" : "open", mouth: "smile" }, { prop: null, propIn: 0, hat: null, hatIn: 0, pack: 0 }, { t: 0, ears: 0, tail: 0.2 });
  }, [kind, chosen, paper]);
  return <canvas ref={canvas} width={192} height={192} aria-hidden />;
};

/** Which one, and what it's called. Only there once it's been turned on. */
export const PetChoices = () => {
  const { petKind = "bunny", petName = "" } = usePrefs();
  const group = useId();
  const field = useId();
  const [name, setName] = useState(petName);
  const save = () => { if (name.trim() !== petName) patchPrefs({ petName: name.trim() }); };
  return (
    <>
      <Row label="Which one" stack>
        <div role="radiogroup" aria-label="Which pet" className="pet-choices">
          {KINDS.map(({ id, label }) => (
            <label key={id} className="pet-choice">
              <input type="radio" name={group} checked={id === petKind} onChange={() => patchPrefs({ petKind: id })} />
              <Portrait kind={id} chosen={id === petKind} />
              {label}
            </label>
          ))}
        </div>
      </Row>
      <Row label="Its name" htmlFor={field}>
        <form onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Input id={field} value={name} maxLength={16} autoComplete="off" placeholder="Anything you like" onChange={(e) => setName(e.target.value)} onBlur={save} className="w-56 max-w-full" />
        </form>
      </Row>
    </>
  );
};
