import { mapThemes, type MapTheme } from "../lib/mapThemes";

interface Props {
  theme: MapTheme;
  onChange: (theme: MapTheme) => void;
}

export default function MapStylePicker({ theme, onChange }: Props) {
  return (
    <label className="glass flex flex-col gap-1 px-3 py-2 text-xs text-neutral-300">
      Map theme
      <select
        value={theme}
        onChange={(e) => onChange(e.target.value as MapTheme)}
        className="cursor-pointer bg-transparent text-sm text-white"
      >
        {Object.keys(mapThemes).map((name) => (
          <option key={name} className="bg-gray-900">{name}</option>
        ))}
      </select>
    </label>
  );
}
