import type { LineLayerSpecification } from "maplibre-gl";

export const mapThemes = {
  "Dark Matter": "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
  Positron: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  "OSM Liberty": "https://tiles.openfreemap.org/styles/liberty",
};

export type MapTheme = keyof typeof mapThemes;

// CARTO tiles already contain region lines at zooms where the built-in
// state layer only draws macroregions. Liberty uses OpenMapTiles instead.
export function regionBoundaries(theme: MapTheme): LineLayerSpecification & { beforeId: string } {
  const liberty = theme === "OSM Liberty";
  return {
    id: "region-boundaries",
    type: "line",
    source: liberty ? "openmaptiles" : "protomaps",
    "source-layer": liberty ? "boundary" : "boundaries",
    beforeId: liberty ? "boundary_2" : "boundary_country_outline",
    filter: liberty
      ? ["all",
          ["==", ["get", "admin_level"], 4],
          ["!=", ["get", "maritime"], 1],
          ["!=", ["get", "disputed"], 1],
          ["!", ["has", "claimed_by"]],
        ]
      : ["==", ["get", "kind_detail"], 4],
    paint: {
      "line-color": theme === "Dark Matter" ? "#a3abb8" : "#56506a",
      "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.5, 4, 1, 8, 1.5],
      "line-opacity": ["interpolate", ["linear"], ["zoom"], 1, 0.45, 4, 0.85],
    },
  };
}
