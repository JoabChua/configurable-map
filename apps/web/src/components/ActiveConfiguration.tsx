import { useState } from "react";
import type { SavedConfiguration } from "@configurable-map/shared";

type Props = {
  saved: SavedConfiguration;
  isOwner: boolean;
  onCustomise: () => void;
  onPublish: () => void;
};

/** Actions for the open configuration. Rendered with a key, so its state resets per item. */
export function ActiveConfiguration({ saved, isOwner, onCustomise, onPublish }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [copyLabel, setCopyLabel] = useState("Copy link");
  const canPublish = isOwner && saved.visibility === "private";

  const copyLink = () =>
    navigator.clipboard.writeText(window.location.href).then(
      () => setCopyLabel("Link copied"),
      () => setCopyLabel("Copy it from the address bar"),
    );

  return (
    <section className="active" aria-label="Open configuration">
      <p className="hint">Showing</p>
      <h2 className="active-name">{saved.name}</h2>
      {confirming ? (
        <>
          <p>All users will be able to open this. It can't be unpublished.</p>
          <div className="actions">
            <button type="button" className="primary" onClick={onPublish}>
              Publish to everyone
            </button>
            <button type="button" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div className="actions">
          <button type="button" className="primary" onClick={onCustomise}>
            Customise
          </button>
          {canPublish && (
            <button type="button" onClick={() => setConfirming(true)}>
              Publish
            </button>
          )}
          {saved.owner && saved.visibility === "published" && (
            <button type="button" onClick={copyLink}>
              {copyLabel}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
