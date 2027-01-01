import type {
  ApiErrorBody,
  ConfigurationSummary,
  CreateConfiguration,
  SavedConfiguration,
  User,
} from "@configurable-map/shared";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const UNREACHABLE = "The configuration service can't be reached.";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch {
    throw new ApiError(0, UNREACHABLE);
  }
  // A body that isn't JSON came from the proxy rather than from our API.
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    throw new ApiError(response.status, (body as ApiErrorBody | null)?.message ?? UNREACHABLE);
  }
  return body as T;
}

export const listUsers = () => request<User[]>("/users");

/** All calls below are made as one user. EXTENDING: send a bearer token here instead. */
export const createApi = (userId: string) => {
  const headers = { "X-User-Id": userId };
  const collection = (datasetId: string) => `/datasets/${encodeURIComponent(datasetId)}/configurations`;
  const item = (id: string) => `/configurations/${encodeURIComponent(id)}`;

  return {
    list: (datasetId: string) => request<ConfigurationSummary[]>(collection(datasetId), { headers }),
    getDefault: (datasetId: string) =>
      request<SavedConfiguration>(`${collection(datasetId)}/default`, { headers }),
    get: (id: string) => request<SavedConfiguration>(item(id), { headers }),
    create: (datasetId: string, input: CreateConfiguration) =>
      request<SavedConfiguration>(collection(datasetId), {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
    publish: (id: string) => request<SavedConfiguration>(`${item(id)}/publish`, { method: "POST", headers }),
  };
};
