import { useEffect, useState } from "react";
import type { User } from "@configurable-map/shared";
import { listUsers } from "../api/client";

const STORAGE_KEY = "demo-user";

/** DEMO ONLY: lets one person play several users. Real sign-in would replace this hook. */
export function useDemoUser() {
  const [users, setUsers] = useState<User[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listUsers()
      .then((found) => {
        if (cancelled) return;
        const remembered = localStorage.getItem(STORAGE_KEY);
        setUsers(found);
        setUserId(found.find((user) => user.id === remembered)?.id ?? found[0]?.id ?? null);
        setError(null);
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const switchUser = (id: string) => {
    localStorage.setItem(STORAGE_KEY, id);
    setUserId(id);
  };

  return { users, userId, error, switchUser, retry: () => setAttempt((count) => count + 1) };
}
