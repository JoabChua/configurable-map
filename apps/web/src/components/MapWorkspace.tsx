import { memo, useCallback, useEffect, useState } from "react";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import "@arcgis/map-components/components/arcgis-map";
import "@arcgis/map-components/components/arcgis-legend";
import "@arcgis/map-components/components/arcgis-feature-table";
import "@arcgis/map-components/components/arcgis-expand";
import type { ArcgisMapCustomEvent } from "@arcgis/map-components";
import type { ArcgisFeatureTable } from "@arcgis/map-components/components/arcgis-feature-table";
import type { Configuration } from "@configurable-map/shared";
import { configure } from "../configuration/configure";
import { FEATURE_LAYER_URL } from "../dataset";

// On narrow screens the open legend would cover most of the map, so it starts collapsed.
// Matches the breakpoint in index.css.
const LEGEND_STARTS_OPEN = !window.matchMedia("(max-width: 800px)").matches;

type Props = {
  /** null until one has loaded; the layer's own styling shows meanwhile. */
  config: Configuration | null;
  onLayerReady: (layer: FeatureLayer) => void;
  onLayerError: () => void;
};

/** The map and table. Knows how to apply a configuration, not where it came from. */
export const MapWorkspace = memo(function MapWorkspace({ config, onLayerReady, onLayerError }: Props) {
  const [layer, setLayer] = useState<FeatureLayer | null>(null);
  const [table, setTable] = useState<ArcgisFeatureTable | null>(null);

  const handleReady = useCallback(
    (event: ArcgisMapCustomEvent<void>) => {
      const view = event.target.view;

      const layer = new FeatureLayer({
        url: FEATURE_LAYER_URL,
        outFields: ["*"],
        // The service hides trees when zoomed out past 1:10,000. A phone has to zoom out
        // further than that to fit the whole area, so it would open on an empty map.
        minScale: 0,
        popupTemplate: {
          title: "{Cmn_Name} (Tree {Tree_ID})",
          content: [
            {
              type: "fields",
              fieldInfos: [
                { fieldName: "Sci_Name", label: "Scientific name" },
                { fieldName: "Status", label: "Status" },
                { fieldName: "Condition", label: "Condition" },
                { fieldName: "Height", label: "Height (ft)" },
                { fieldName: "Native", label: "Native" },
                { fieldName: "Land_Use", label: "Land use" },
              ],
            },
          ],
        },
      });

      view?.map?.add(layer);
      layer.when(() => {
        if (layer.fullExtent) view?.goTo(layer.fullExtent).catch(() => {});
        setLayer(layer);
        onLayerReady(layer);
      }, onLayerError);
    },
    [onLayerReady, onLayerError],
  );

  // An effect, not the starter's inline ref callback: that ran on every render, so any
  // state change would have put the sample configuration back.
  useEffect(() => {
    if (layer && table && config) configure(layer, table, config);
  }, [layer, table, config]);

  return (
    <main className="workspace">
      <arcgis-map id="map" basemap="topo-vector" onarcgisViewReadyChange={handleReady} className="workspace-map">
        <arcgis-expand slot="bottom-left" expanded={LEGEND_STARTS_OPEN}>
          <arcgis-legend />
        </arcgis-expand>
      </arcgis-map>
      {layer && (
        <arcgis-feature-table ref={setTable} referenceElement="map" layer={layer} className="workspace-table" />
      )}
    </main>
  );
});
