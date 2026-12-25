import { useCallback, useEffect, useState } from "react";
import { api } from "../libs/ajax";

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export const buildQuery = (params: QueryParams = {}) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
};

type Result<T> = { key: string | null; data?: T; error?: string };

// Gọi GET và giữ kết quả. url = null thì không gọi.
// const { data, loading, error, reload } = useDataSource<Member[]>(API.MEMBERS.LIST);
export function useDataSource<T>(url: string | null, params?: QueryParams) {
  const path = url ? `${url}${buildQuery(params)}` : null;
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result<T>>({ key: null });

  const requestKey = path ? `${path}#${version}` : null;

  useEffect(() => {
    if (!path || !requestKey) return;
    let cancelled = false;
    api<T>(path).then(
      (data) => !cancelled && setResult({ key: requestKey, data }),
      (err: unknown) =>
        !cancelled &&
        setResult({
          key: requestKey,
          error: err instanceof Error ? err.message : "Không tải được dữ liệu",
        }),
    );
    return () => {
      cancelled = true;
    };
  }, [path, requestKey]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const loading = requestKey !== null && result.key !== requestKey;

  return { data: result.data, error: result.error, loading, reload };
}
