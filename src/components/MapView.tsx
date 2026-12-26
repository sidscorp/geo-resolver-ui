import { useRef, useEffect, useCallback } from "react";
import Map, { Source, Layer, type MapRef } from "react-map-gl/maplibre";
import { mapThemes, regionBoundaries, type MapTheme } from "../lib/mapThemes";

interface Props {
  geojson: GeoJSON.Feature | null;
  bounds: [number, number, number, number] | null;
  theme: MapTheme;
}

export default function MapView({ geojson, bounds, theme }: Props) {
  const mapRef = useRef<MapRef>(null);
  const boundaries = regionBoundaries(theme);

  const onLoad = useCallback(() => {
    if (bounds && mapRef.current) {
      mapRef.current.fitBounds(
        [
          [bounds[0], bounds[1]],
          [bounds[2], bounds[3]],
        ],
        { padding: window.innerWidth < 640 ? 30 : 60, duration: 1200 },
      );
    }
  }, [bounds]);

  useEffect(() => {
    if (bounds && mapRef.current) {
      mapRef.current.fitBounds(
        [
          [bounds[0], bounds[1]],
          [bounds[2], bounds[3]],
        ],
        { padding: window.innerWidth < 640 ? 30 : 60, duration: 1200 },
      );
    }
  }, [bounds]);

  return (
    <Map
      ref={mapRef}
      onLoad={onLoad}
      initialViewState={{ longitude: 0, latitude: 20, zoom: 1.5 }}
      style={{ width: "100%", height: "100%" }}
      mapStyle={mapThemes[theme]}
      attributionControl={false}
    >
      <Layer key={boundaries.source} {...boundaries} />
      {geojson && (
        <Source id="result" type="geojson" data={geojson}>
          <Layer
            id="result-fill"
            type="fill"
            paint={{
              "fill-color": "#3b82f6",
              "fill-opacity": 0.25,
            }}
          />
          <Layer
            id="result-outline"
            type="line"
            paint={{
              "line-color": "#60a5fa",
              "line-width": 2,
            }}
          />
        </Source>
      )}
    </Map>
  );
}
