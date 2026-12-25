import { useState } from "react";
import { useDataSource, type QueryParams } from "./useDataSource";

export type ListResponse<T> = { rows: T[]; total: number };

type Options = {
  pageSize?: number;
  sort?: string;
  filters?: QueryParams;
};

// Điều khiển bảng danh sách: phân trang, sắp xếp, tìm kiếm, lọc
// const list = useListController<Member>(API.MEMBERS.LIST, { pageSize: 20 });
export function useListController<T>(url: string, options: Options = {}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(options.pageSize ?? 20);
  const [sort, setSort] = useState(options.sort ?? "");
  const [search, setSearchValue] = useState("");
  const [filters, setFiltersValue] = useState<QueryParams>(options.filters ?? {});

  const { data, loading, error, reload } = useDataSource<ListResponse<T> | T[]>(url, {
    page,
    limit: pageSize,
    sort,
    q: search,
    ...filters,
  });

  const rows = Array.isArray(data) ? data : (data?.rows ?? []);
  const total = Array.isArray(data) ? data.length : (data?.total ?? 0);

  // Đổi điều kiện tìm/lọc thì quay về trang 1
  const setSearch = (value: string) => {
    setSearchValue(value);
    setPage(1);
  };
  const setFilter = (key: string, value: QueryParams[string]) => {
    setFiltersValue((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };
  // Bấm lại cùng cột thì đảo chiều: "full_name" <-> "-full_name"
  const toggleSort = (field: string) =>
    setSort((prev) => (prev === field ? `-${field}` : field));

  return {
    rows,
    total,
    loading,
    error,
    reload,
    page,
    setPage,
    pageSize,
    setPageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    sort,
    toggleSort,
    search,
    setSearch,
    filters,
    setFilter,
  };
}
