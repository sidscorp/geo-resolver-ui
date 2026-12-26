import { useEffect, useState } from "react";
import type { StepInfo } from "../lib/api";

const sources: Record<string, string> = {
  divisions: "Administrative boundaries",
  "land features": "Land features",
  "water features": "Water features",
  "land use": "Land use",
  POIs: "Points of interest",
};

function activity(step?: StepInfo): string {
  if (!step) return "Looking up place names…";
  if (step.type === "select" || step.tool === "finalize") return "Preparing the map…";
  if (step.type === "thinking") return "Interpreting your search…";

  const message = step.message ?? "";
  const match = /^Searched (.+): (\d+) results?$/.exec(message);
  if (match) {
    const [, source, count] = match;
    return `${sources[source] ?? source} · ${count} ${count === "1" ? "match" : "matches"}`;
  }
  return message || "Checking map data…";
}

export default function SearchProgress({ step }: { step?: StepInfo }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      setSeconds(Math.floor((performance.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="glass mt-2 flex max-w-xl items-center gap-3 px-4 py-2 text-sm">
      <span role="status" className="flex-1 wrap-anywhere text-neutral-200">
        {activity(step)}
      </span>
      <span role="timer" aria-label="Elapsed time" className="text-xs tabular-nums text-neutral-400">
        {seconds}s
      </span>
    </div>
  );
}
