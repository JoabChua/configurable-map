import { useState } from "react";
import { moveItem, type DatasetField } from "../configuration/fields";

type Props = {
  columns: string[];
  fields: DatasetField[];
  error: string | undefined;
  onChange: (columns: string[]) => void;
};

/** One ordered list holds both settings: position is column order, absence means hidden. */
export function ColumnsEditor({ columns, fields, error, onChange }: Props) {
  const [filter, setFilter] = useState("");
  const hidden = fields.filter(
    (field) => !columns.includes(field.name) && field.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  return (
    <fieldset>
      <legend>Table columns</legend>
      <ol className="columns">
        {columns.map((name, index) => (
          <li key={name}>
            <span>{name}</span>
            <button
              type="button"
              className="icon"
              aria-label={`Move ${name} earlier`}
              disabled={index === 0}
              onClick={() => onChange(moveItem(columns, index, -1))}
            >
              ↑
            </button>
            <button
              type="button"
              className="icon"
              aria-label={`Move ${name} later`}
              disabled={index === columns.length - 1}
              onClick={() => onChange(moveItem(columns, index, 1))}
            >
              ↓
            </button>
            <button
              type="button"
              className="icon"
              aria-label={`Hide ${name}`}
              onClick={() => onChange(columns.filter((column) => column !== name))}
            >
              ×
            </button>
          </li>
        ))}
      </ol>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <label className="field">
        Hidden columns
        <input
          type="search"
          placeholder="Find a column to show"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      </label>
      <ul className="hidden-columns">
        {hidden.map((field) => (
          <li key={field.name}>
            <button type="button" aria-label={`Show ${field.name}`} onClick={() => onChange([...columns, field.name])}>
              + {field.name}
            </button>
          </li>
        ))}
        {hidden.length === 0 && <li className="hint">No matching columns.</li>}
      </ul>
    </fieldset>
  );
}
