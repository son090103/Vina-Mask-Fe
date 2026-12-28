import type { AclRole } from "@share/types";
import { API } from "../config/api";
import { api, download } from "../libs/ajax";
import { buildQuery } from "../hooks/useDataSource";

// Dòng thành viên do /api/members trả về (theo FIELDS_USER, không có mật khẩu)
export type Member = {
  id: number;
  full_name: string;
  job_title: string | null; // Chức vụ
  email: string;
  acl_roles: AclRole[]; // nhiều quyền, [] = chưa có quyền
  is_active: boolean;
  created_at: string;
  updated_at?: string;
};

export type MemberQuery = {
  keyword?: string;
  acl_role?: string;
  is_active?: string; // "true" | "false"
  sort?: string; // vd "created_at:desc", "full_name:asc"
  page?: number;
  limit?: number;
};

export type MemberListResult = {
  rows: Member[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

// Dữ liệu gửi lên khi thêm/sửa (password để trống khi sửa = giữ nguyên)
export type MemberInput = Partial<
  Omit<Member, "id" | "created_at" | "updated_at">
> & {
  password?: string;
};

const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

export const memberApi = {
  list: (query: MemberQuery = {}) =>
    api<MemberListResult>(`${API.MEMBERS.LIST}${buildQuery(query)}`),
  get: (id: number) => api<Member>(API.MEMBERS.DETAIL(id)),
  create: (body: MemberInput) =>
    api<Member>(API.MEMBERS.LIST, json("POST", body)),
  update: (id: number, body: MemberInput) =>
    api<Member>(API.MEMBERS.DETAIL(id), json("PUT", body)),
  // Không có xóa: nghỉ việc thì khóa bằng update(id, { ..., is_active: false })
  // File Excel theo mẫu (khổ ngang A4), cùng bộ lọc với danh sách
  exportExcel: (query: MemberQuery = {}) => {
    const { keyword, acl_role, is_active, sort } = query;
    const date = new Date().toLocaleDateString("sv-SE", {
      timeZone: "Asia/Ho_Chi_Minh",
    });
    return download(
      `${API.MEMBERS.EXPORT}${buildQuery({ keyword, acl_role, is_active, sort })}`,
      `danh-sach-thanh-vien-${date}.xlsx`,
    );
  },
};
