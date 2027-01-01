import type { ReactNode } from "react";
import type { DatasetField } from "../configuration/fields";

type Ramp<S> = { field: string; stops: S[] };

type Props<S> = {
  label: string;
  /** What each stop sets, e.g. "Colour". */
  outputLabel: string;
  ramp: Ramp<S> | undefined;
  fields: DatasetField[];
  limits: { min: number; max: number };
  error: string | undefined;
  onToggle: (enabled: boolean) => void;
  onFieldChange: (field: string) => void;
  onStopsChange: (stops: S[]) => void;
  renderOutput: (stop: S, onChange: (stop: S) => void, label: string) => ReactNode;
};

/** Edits a field and its stops. Used for both colour and size. */
export function RampEditor<S extends { value: number }>({
  label,
  outputLabel,
  ramp,
  fields,
  limits,
  error,
  onToggle,
  onFieldChange,
  onStopsChange,
  renderOutput,
}: Props<S>) {
  const replace = (index: number, stop: S) =>
    onStopsChange(ramp!.stops.map((current, i) => (i === index ? stop : current)));

  const addStop = () => {
    const [previous, last] = ramp!.stops.slice(-2);
    onStopsChange([...ramp!.stops, { ...last, value: last.value + (last.value - previous.value) }]);
  };

  return (
    <fieldset>
      <legend>
        <label className="toggle">
          <input type="checkbox" checked={ramp !== undefined} onChange={(event) => onToggle(event.target.checked)} />
          {label}
        </label>
      </legend>
      {ramp && (
        <>
          <label className="field">
            Attribute
            <select value={ramp.field} onChange={(event) => onFieldChange(event.target.value)}>
              {!fields.some((field) => field.name === ramp.field) && <option>{ramp.field}</option>}
              {fields.map((field) => (
                <option key={field.name}>{field.name}</option>
              ))}
            </select>
          </label>
          <div className="stops">
            <span className="hint">Value</span>
            <span className="hint">{outputLabel}</span>
            <span />
            {ramp.stops.map((stop, index) => (
              <div className="stop" key={index}>
                <input
                  type="number"
                  step="any"
                  aria-label={`${label}, stop ${index + 1} value`}
                  value={Number.isNaN(stop.value) ? "" : stop.value}
                  onChange={(event) => replace(index, { ...stop, value: event.target.valueAsNumber })}
                />
                {renderOutput(stop, (next) => replace(index, next), `${label}, stop ${index + 1} ${outputLabel}`)}
                <button
                  type="button"
                  className="icon"
                  aria-label={`Remove stop ${index + 1}`}
                  disabled={ramp.stops.length <= limits.min}
                  onClick={() => onStopsChange(ramp.stops.filter((_, i) => i !== index))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          {ramp.stops.length < limits.max && (
            <button type="button" className="link" onClick={addStop}>
              Add stop
            </button>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </>
      )}
    </fieldset>
  );
}
