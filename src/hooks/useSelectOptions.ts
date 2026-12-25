import { SELECT_FIELD_MODE } from "@share/constants";
import type { Field, SelectOption } from "@share/types";
import { useDataSource } from "./useDataSource";

type Item = { id: number; full_name?: string; name?: string; code?: string };

const EMPTY: readonly SelectOption[] = [];

// Lựa chọn cho field select: ARRAY lấy options có sẵn, API gọi server (giá trị là id)
export function useSelectOptions(field: Field) {
  const select = field.select;
  const url = select?.mode === SELECT_FIELD_MODE.API && select.url ? select.url : null;
  const { data, loading } = useDataSource<Item[] | { rows: Item[] }>(url, url ? { limit: 100 } : undefined);

  if (!url) return { options: select?.options ?? EMPTY, loading: false };

  const items = Array.isArray(data) ? data : (data?.rows ?? []);
  const options = items.map((item) => ({
    value: String(item.id),
    label: item.full_name ?? item.name ?? item.code ?? String(item.id),
  }));
  return { options, loading };
}
