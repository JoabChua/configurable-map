import type FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import type { ValueRange } from "./fields";

/** Asks the feature service for a field's lowest and highest values. */
export async function queryFieldRange(layer: FeatureLayer, field: string): Promise<ValueRange | null> {
  const query = layer.createQuery();
  query.returnGeometry = false;
  query.outStatistics = (["min", "max"] as const).map((statisticType) => ({
    statisticType,
    onStatisticField: field,
    outStatisticFieldName: `${statisticType}_value`,
  })) as typeof query.outStatistics;

  const { features } = await layer.queryFeatures(query);
  const { min_value: min, max_value: max } = features[0]?.attributes ?? {};
  return typeof min === "number" && typeof max === "number" ? { min, max } : null;
}
