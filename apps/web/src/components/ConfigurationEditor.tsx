import { useState, type FormEvent } from "react";
import type FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import {
  COLOR_STOP_LIMITS,
  SIZE_STOP_LIMITS,
  createConfigurationSchema,
  type ColorStop,
  type Configuration,
  type CreateConfiguration,
  type SizeStop,
} from "@configurable-map/shared";
import { queryFieldRange } from "../configuration/fieldRange";
import { spreadStops, symbologyFields, type DatasetField } from "../configuration/fields";
import { ColumnsEditor } from "./ColumnsEditor";
import { RampEditor } from "./RampEditor";

const NEW_COLOR_STOPS: ColorStop[] = [
  { value: 0, color: "#fff3b0" },
  { value: 100, color: "#9e2a2b" },
];
const NEW_SIZE_STOPS: SizeStop[] = [
  { value: 0, size: 4 },
  { value: 100, size: 24 },
];

type Props = {
  /** Name of the configuration this copy started from. */
  basedOn: string;
  draft: Configuration;
  fields: DatasetField[];
  layer: FeatureLayer | null;
  /** Takes an updater, because range lookups finish after other edits may have been made. */
  onChange: (update: (draft: Configuration) => Configuration) => void;
  onSave: (input: CreateConfiguration) => Promise<void>;
  onCancel: () => void;
};

export function ConfigurationEditor({ basedOn, draft, fields, layer, onChange, onSave, onCancel }: Props) {
  const [name, setName] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rangeLookups, setRangeLookups] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);

  const numericFields = symbologyFields(fields);
  const { color, size } = draft.symbolConfig;

  // The same schema the API uses, so the form can't accept something the API would reject.
  const result = createConfigurationSchema.safeParse({ name, config: draft });
  const errorAt = (...path: string[]) =>
    result.error?.issues.find((issue) => path.every((key, index) => issue.path[index] === key))?.message;
  // Until a new field's range arrives, the stops still belong to the previous field.
  const fitting = rangeLookups > 0;
  const nameError = submitted ? errorAt("name") : undefined;

  const setSymbol = <K extends "color" | "size">(kind: K, value: Configuration["symbolConfig"][K]) =>
    onChange((current) => ({ ...current, symbolConfig: { ...current.symbolConfig, [kind]: value } }));

  /** Switches field, then fits the stops to that field's real values. */
  const chooseField = async (kind: "color" | "size", field: string) => {
    if (kind === "color") setSymbol("color", { field, stops: color?.stops ?? NEW_COLOR_STOPS });
    else setSymbol("size", { field, stops: size?.stops ?? NEW_SIZE_STOPS });

    // If the lookup fails the old values stay, and the user can still type their own.
    setRangeLookups((count) => count + 1);
    const range = layer && (await queryFieldRange(layer, field).catch(() => null));
    setRangeLookups((count) => count - 1);
    if (!range) return;
    onChange((current) => {
      const symbols = current.symbolConfig;
      if (symbols[kind]?.field !== field) return current; // The user has moved on.
      const next =
        kind === "color"
          ? { color: { field, stops: spreadStops(symbols.color!.stops, range) } }
          : { size: { field, stops: spreadStops(symbols.size!.stops, range) } };
      return { ...current, symbolConfig: { ...symbols, ...next } };
    });
  };

  const toggle = (kind: "color" | "size") => (enabled: boolean) => {
    if (!enabled) setSymbol(kind, undefined);
    else if (numericFields.length > 0) void chooseField(kind, numericFields[0].name);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving || fitting) return;
    setSubmitted(true);
    setSaveError(null);
    if (!result.success) return;
    setSaving(true);
    try {
      await onSave(result.data);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "The configuration couldn't be saved.");
      setSaving(false);
    }
  };

  return (
    <form className="editor" onSubmit={submit} noValidate>
      <div className="editor-body">
        <h2 className="active-name">New configuration</h2>
        <p className="hint">
          Based on "{basedOn}", which won't change. Your edits show on the map and table as you make them.
        </p>
        <label className="field">
          Name
          <input
            value={name}
            maxLength={80}
            aria-invalid={nameError !== undefined}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        {nameError && (
          <p className="error" role="alert">
            {nameError}
          </p>
        )}
        <RampEditor<ColorStop>
          label="Colour by attribute"
          outputLabel="Colour"
          ramp={color}
          fields={numericFields}
          limits={COLOR_STOP_LIMITS}
          error={errorAt("config", "symbolConfig", "color")}
          onToggle={toggle("color")}
          onFieldChange={(field) => void chooseField("color", field)}
          onStopsChange={(stops) => setSymbol("color", { field: color!.field, stops })}
          renderOutput={(stop, update, label) => (
            <input
              type="color"
              aria-label={label}
              value={stop.color}
              onChange={(event) => update({ ...stop, color: event.target.value })}
            />
          )}
        />
        <RampEditor<SizeStop>
          label="Size by attribute"
          outputLabel="Size (pt)"
          ramp={size}
          fields={numericFields}
          limits={SIZE_STOP_LIMITS}
          error={errorAt("config", "symbolConfig", "size")}
          onToggle={toggle("size")}
          onFieldChange={(field) => void chooseField("size", field)}
          onStopsChange={(stops) => setSymbol("size", { field: size!.field, stops })}
          renderOutput={(stop, update, label) => (
            <input
              type="number"
              min={1}
              max={100}
              step="any"
              aria-label={label}
              value={Number.isNaN(stop.size) ? "" : stop.size}
              onChange={(event) => update({ ...stop, size: event.target.valueAsNumber })}
            />
          )}
        />
        <ColumnsEditor
          columns={draft.tableConfig.columns}
          fields={fields}
          error={errorAt("config", "tableConfig")}
          onChange={(columns) => onChange((current) => ({ ...current, tableConfig: { columns } }))}
        />
      </div>
      <div className="editor-footer">
        {saveError && (
          <p className="error" role="alert">
            {saveError}
          </p>
        )}
        <div className="actions">
          <button type="submit" className="primary" disabled={saving || fitting}>
            {saving ? "Saving…" : fitting ? "Reading values…" : "Save configuration"}
          </button>
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </form>
  );
}
