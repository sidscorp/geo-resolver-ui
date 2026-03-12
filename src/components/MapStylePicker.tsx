interface Props {
  mapStyle: string;
  onChange: (style: string) => void;
}

const MAP_STYLES = [
  { label: "Dark Matter", url: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json" },
  { label: "Positron", url: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json" },
  { label: "OSM Liberty", url: "https://tiles.openfreemap.org/styles/liberty" },
];

export default function MapStylePicker({ mapStyle, onChange }: Props) {
  return (
    <select
      value={mapStyle}
      onChange={(e) => onChange(e.target.value)}
      className="glass px-2 py-1 text-xs text-white bg-transparent border border-white/20 rounded cursor-pointer"
    >
      {MAP_STYLES.map((s) => (
        <option key={s.url} value={s.url} className="bg-gray-900">
          {s.label}
        </option>
      ))}
    </select>
  );
}
