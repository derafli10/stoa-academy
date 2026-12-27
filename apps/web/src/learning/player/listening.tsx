"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { primaryButton, secondaryButton, textButton } from "@/components/styles";
import { id } from "@/messages/id";

const { player } = id;

const noChanges = () => () => undefined;
const canSpeak = () => "speechSynthesis" in window;
const startLimit = 4000;

/** Device speech is for practice only. Scored listening needs a fixed recording. */
export function Listening({ intro, script }: Readonly<{ intro: string; script: string }>) {
  const isSupported = useSyncExternalStore(noChanges, canSpeak, () => true);
  const [state, setState] = useState<"idle" | "playing" | "played" | "failed">("idle");

  const stop = useRef<() => void>(() => undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (canSpeak()) window.speechSynthesis.cancel();
    },
    [],
  );

  const play = () => {
    const { speechSynthesis } = window;
    speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(script);
    speech.lang = "en-GB";
    speech.rate = 0.85;
    const voices = speechSynthesis.getVoices();
    const voice = voices.find(({ lang }) => /^en[-_](GB|US)/.test(lang));
    if (voice) speech.voice = voice;
    // Some devices report the end without making a sound, or never start. Show the text then.
    let hasStarted = false;
    let wasStopped = false;
    speech.onstart = () => {
      hasStarted = true;
      clearTimeout(timer.current);
    };
    speech.onend = () => {
      clearTimeout(timer.current);
      setState(hasStarted || wasStopped ? "played" : "failed");
    };
    speech.onerror = ({ error }) => {
      clearTimeout(timer.current);
      setState(error === "canceled" || error === "interrupted" ? "played" : "failed");
    };
    timer.current = setTimeout(() => {
      speechSynthesis.cancel();
      setState("failed");
    }, startLimit);
    stop.current = () => {
      wasStopped = true;
      clearTimeout(timer.current);
      speechSynthesis.cancel();
      setState("played");
    };
    setState("playing");
    speechSynthesis.speak(speech);
  };

  if (!isSupported || state === "failed") {
    return (
      <>
        <p role="status" className="mt-4 text-lg">
          {player.noVoice}
        </p>
        <p lang="en" className="mt-4 rounded-lg border border-line bg-white p-5 text-lg leading-relaxed">
          {script}
        </p>
      </>
    );
  }

  return (
    <>
      <p className="mt-4 text-lg leading-relaxed">{intro}</p>
      {state === "playing" ? (
        <button
          type="button"
          className={`${secondaryButton} mt-6`}
          onClick={() => stop.current()}
        >
          {player.stop}
        </button>
      ) : (
        <button type="button" className={`${primaryButton} mt-6`} onClick={play}>
          {state === "played" ? player.playAgain : player.play}
        </button>
      )}
      <p className="mt-3 text-muted">{player.deviceVoice}</p>
      <details className="mt-6">
        <summary className={`${textButton} inline-block`}>{player.showScript}</summary>
        <p lang="en" className="mt-1 text-lg leading-relaxed">
          {script}
        </p>
      </details>
    </>
  );
}
