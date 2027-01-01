/** Must match the dataset id seeded by the API. */
export const DATASET_ID = "landscape-trees";

// This is a REST API - you can open this url on the browser to see the available fields in the layer
export const FEATURE_LAYER_URL =
  "https://services.arcgis.com/V6ZHFr6zdgNZuVG0/arcgis/rest/services/Landscape_Trees/FeatureServer/0";

/** Numeric, but meaningless as a colour or size ramp. */
export const NON_SYMBOLOGY_FIELDS = new Set(["FID", "Tree_ID", "Longitude", "Latitude"]);
