import { useCallback, useMemo, useState } from "react";
import type FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import { configurationSchema, type Configuration, type CreateConfiguration } from "@configurable-map/shared";
import { ActiveConfiguration } from "./components/ActiveConfiguration";
import { ConfigurationEditor } from "./components/ConfigurationEditor";
import { ConfigurationList } from "./components/ConfigurationList";
import { MapWorkspace } from "./components/MapWorkspace";
import { matchToDataset, type DatasetField } from "./configuration/fields";
import { DATASET_ID } from "./dataset";
import { forgetLinkedConfiguration, useConfigurations } from "./hooks/useConfigurations";
import { useDemoUser } from "./hooks/useDemoUser";

/** `preview` is the last valid draft, so a half-typed value never reaches the map. */
type Editing = { draft: Configuration; preview: Configuration };

/** On narrow screens the map stays in view and one of these fills the space below it. */
const PANELS = [
  { id: "configurations", label: "Configurations" },
  { id: "table", label: "Table" },
] as const;

export default function App() {
  const { users, userId, error: userError, switchUser, retry } = useDemoUser();
  const { items, active, notice, open, create, publish } = useConfigurations(DATASET_ID, userId);
  const [layer, setLayer] = useState<FeatureLayer | null>(null);
  const [layerFailed, setLayerFailed] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);

  const [panel, setPanel] = useState<(typeof PANELS)[number]["id"]>("configurations");

  const handleLayerError = useCallback(() => setLayerFailed(true), []);
  const fields = useMemo<DatasetField[]>(
    () => layer?.fields.map(({ name, type }) => ({ name, type })) ?? [],
    [layer],
  );

  const wanted = editing?.preview ?? active?.config ?? null;
  const applied = useMemo(
    () => (wanted && fields.length > 0 ? matchToDataset(wanted, fields.map((field) => field.name)) : null),
    [wanted, fields],
  );

  const changeUser = (id: string) => {
    forgetLinkedConfiguration();
    switchUser(id);
  };
  const startEditing = () => {
    if (applied) setEditing({ draft: applied.config, preview: applied.config });
  };
  const changeDraft = (update: (draft: Configuration) => Configuration) =>
    setEditing((current) => {
      if (!current) return current;
      const draft = update(current.draft);
      return { draft, preview: configurationSchema.safeParse(draft).success ? draft : current.preview };
    });
  const save = async (input: CreateConfiguration) => {
    await create(input);
    setEditing(null);
  };

  return (
    <div className="app" data-panel={panel}>
      <div className="panel-switch" role="group" aria-label="Show below the map">
        {PANELS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={panel === id} onClick={() => setPanel(id)}>
            {label}
          </button>
        ))}
      </div>
      <aside className="sidebar">
        <header>
          <h1>Landscape Trees</h1>
          {users.length > 0 && (
            <label className="user">
              Viewing as
              <select
                value={userId ?? ""}
                disabled={editing !== null}
                onChange={(event) => changeUser(event.target.value)}
              >
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </header>

        {userError && (
          <div className="notice" role="alert">
            <p>{userError} The map is using its original styling.</p>
            <button type="button" onClick={retry}>
              Try again
            </button>
          </div>
        )}
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {layerFailed && (
          <p className="notice" role="alert">
            The tree dataset couldn't be loaded. Check your connection and reload the page.
          </p>
        )}
        {applied && applied.missing.length > 0 && (
          <p className="notice" role="status">
            No longer in the dataset, so not shown: {applied.missing.join(", ")}.
          </p>
        )}

        {editing && active ? (
          <ConfigurationEditor
            basedOn={active.name}
            draft={editing.draft}
            fields={fields}
            layer={layer}
            onChange={changeDraft}
            onSave={save}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <div className="browse">
            {active && (
              <>
                <ActiveConfiguration
                  key={`${active.id}-${active.visibility}`}
                  saved={active}
                  isOwner={active.owner?.id === userId}
                  onCustomise={startEditing}
                  onPublish={() => void publish(active.id)}
                />
                <ConfigurationList items={items} userId={userId} activeId={active.id} onOpen={(id) => void open(id)} />
              </>
            )}
            {!active && !notice && !userError && <p className="loading hint">Loading configurations…</p>}
          </div>
        )}
      </aside>
      <MapWorkspace config={applied?.config ?? null} onLayerReady={setLayer} onLayerError={handleLayerError} />
    </div>
  );
}
