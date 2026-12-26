import { useState, useCallback } from "react";
import { useResolve } from "./hooks/useResolve";
import MapView from "./components/MapView";
import SearchBar from "./components/SearchBar";
import SearchProgress from "./components/SearchProgress";
import StepsPanel from "./components/StepsPanel";
import ResultMeta from "./components/ResultMeta";
import HistorySidebar, { type HistoryEntry } from "./components/HistorySidebar";
import ErrorBoundary from "./components/ErrorBoundary";
import MapStylePicker from "./components/MapStylePicker";

export default function App() {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [mapStyle, setMapStyle] = useState(
    "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
  );
  const [displayState, setDisplayState] = useState<HistoryEntry | null>(null);
  const showResult = useCallback((entry: HistoryEntry) => {
    setDisplayState(entry);
    setHistory((previous) => [entry, ...previous.slice(0, 19)]);
  }, []);
  const [query, setQuery] = useState("");
  const { steps, isLoading, error, resolve, restore } = useResolve(showResult);

  const handleHistorySelect = useCallback((entry: HistoryEntry) => {
    restore(entry);
    setQuery(entry.query);
    setDisplayState(entry);
    setHistoryOpen(false);
  }, [restore]);

  return (
    <ErrorBoundary>
    <div className="relative w-full h-full">
      <MapView geojson={displayState?.geojson ?? null} bounds={displayState?.bounds ?? null} mapStyle={mapStyle} />

      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flex items-start gap-2 px-4 w-full max-w-2xl">
        <div className="min-w-0 flex-1">
          <SearchBar value={query} onChange={setQuery} onSearch={resolve} isLoading={isLoading} />
          {isLoading && <SearchProgress step={steps.at(-1)} />}
        </div>
        <HistorySidebar
          history={history}
          onSelect={handleHistorySelect}
          isOpen={historyOpen}
          onToggle={() => setHistoryOpen((o) => !o)}
        />
      </div>

      {error && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-10 glass px-4 py-2 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="absolute bottom-4 left-4 z-10">
        <StepsPanel steps={steps} isLoading={isLoading} />
      </div>

      <div className="absolute bottom-4 right-4 z-10 space-y-2">
        <MapStylePicker mapStyle={mapStyle} onChange={setMapStyle} />
        <ResultMeta
          area_km2={displayState?.area_km2 ?? null}
          geometry_type={displayState?.geometry_type ?? null}
          geojson={displayState?.geojson ?? null}
          query={displayState?.query ?? null}
        />
      </div>
    </div>
    </ErrorBoundary>
  );
}
