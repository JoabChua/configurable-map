import { useCallback, useEffect, useRef, useState } from "react";
import type { ConfigurationSummary, CreateConfiguration, SavedConfiguration } from "@configurable-map/shared";
import { ApiError, createApi } from "../api/client";

const LINK_PARAM = "config";
const readLinkedId = () => new URLSearchParams(window.location.search).get(LINK_PARAM);

/** Keeps the address bar in step, so a published configuration can be shared as a link. */
const writeLinkedId = (saved: SavedConfiguration) => {
  const url = new URL(window.location.href);
  if (saved.isDefault) url.searchParams.delete(LINK_PARAM);
  else url.searchParams.set(LINK_PARAM, saved.id);
  window.history.replaceState(null, "", url);
};

/**
 * Call before switching user. Otherwise the previous user's open configuration, still in
 * the address bar, would look like a shared link and open for the next user.
 */
export const forgetLinkedConfiguration = () => {
  const url = new URL(window.location.href);
  url.searchParams.delete(LINK_PARAM);
  window.history.replaceState(null, "", url);
};

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");

/**
 * Loads the configurations `userId` can see and tracks the open one.
 * It starts on the dataset's default, unless the page was opened from a shared link.
 */
export function useConfigurations(datasetId: string, userId: string | null) {
  const [items, setItems] = useState<ConfigurationSummary[]>([]);
  const [active, setActive] = useState<SavedConfiguration | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Only the latest request may change what is open, however slowly the others finish.
  const latest = useRef(0);

  const show = useCallback((saved: SavedConfiguration) => {
    setActive(saved);
    writeLinkedId(saved);
  }, []);

  useEffect(() => {
    if (!userId) return;
    const api = createApi(userId);
    const ticket = ++latest.current;
    // Clear first, so the previous user's private items never show while this one's load.
    setItems([]);
    setActive(null);
    setNotice(null);

    const load = async () => {
      const linkedId = readLinkedId();
      const openFirst = async () => {
        if (!linkedId) return { saved: await api.getDefault(datasetId), message: null };
        try {
          return { saved: await api.get(linkedId), message: null };
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 404) throw error;
          return {
            saved: await api.getDefault(datasetId),
            message: "That configuration isn't available to you, so the default is shown.",
          };
        }
      };
      try {
        const [list, first] = await Promise.all([api.list(datasetId), openFirst()]);
        if (ticket !== latest.current) return;
        setItems(list);
        show(first.saved);
        setNotice(first.message);
      } catch (error) {
        if (ticket !== latest.current) return;
        setNotice(messageOf(error));
      }
    };
    void load();
  }, [datasetId, userId, show]);

  const open = async (id: string) => {
    if (!userId) return;
    const ticket = ++latest.current;
    setNotice(null);
    try {
      const saved = await createApi(userId).get(id);
      if (ticket === latest.current) show(saved);
    } catch (error) {
      if (ticket === latest.current) setNotice(messageOf(error));
    }
  };

  /** Saves and opens a new configuration. Throws, so the form can show why it failed. */
  const create = async (input: CreateConfiguration) => {
    if (!userId) return;
    const ticket = ++latest.current;
    const saved = await createApi(userId).create(datasetId, input);
    if (ticket !== latest.current) return;
    // Default first, then newest, which is the order the API uses.
    setItems((current) => [
      ...current.filter((item) => item.isDefault),
      saved,
      ...current.filter((item) => !item.isDefault),
    ]);
    setNotice(null);
    show(saved);
  };

  const publish = async (id: string) => {
    if (!userId) return;
    const ticket = ++latest.current;
    setNotice(null);
    try {
      const saved = await createApi(userId).publish(id);
      if (ticket !== latest.current) return;
      setItems((current) => current.map((item) => (item.id === id ? saved : item)));
      show(saved);
    } catch (error) {
      if (ticket === latest.current) setNotice(messageOf(error));
    }
  };

  return { items, active, notice, open, create, publish };
}
