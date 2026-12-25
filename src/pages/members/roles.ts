import { ACL_ACTION, ACL_ROLE, ACL_ROLE_ORDER, canDo } from "@share/constants";
import { TASK_EXTEND_ROLES } from "@share/fields_task";
import { access_rules, isAllowed } from "@share/rules";
import { ACL_ROLE_OPTIONS } from "@share/fields_user";
import type { AclRole } from "@share/types";
import type { CheckBoxOption } from "../../components/fields/CheckBoxGroup";

// Nhãn ngắn + màu cho từng quyền (mô tả đầy đủ lấy từ ACL_ROLE_OPTIONS)
export const ROLE_BADGE: Record<AclRole, { label: string; className: string }> =
  {
    [ACL_ROLE.ADMIN]: {
      label: "Quản trị",
      className: "bg-[#fde8e8] text-[#b42318]",
    },
    [ACL_ROLE.OPERATOR]: {
      label: "Điều hành",
      className: "bg-[#e6effc] text-[#1d4ed8]",
    },
    [ACL_ROLE.WRITER]: {
      label: "Nhập liệu",
      className: "bg-[#e1f4e9] text-[#18794e]",
    },
    [ACL_ROLE.READER]: {
      label: "Chỉ xem",
      className: "bg-[#f0f2f0] text-[#4b5a52]",
    },
    [ACL_ROLE.NONE]: {
      label: "Không có quyền",
      className: "bg-[#fff2d5] text-[#986b16]",
    },
  };

export const roleText = (role: AclRole) =>
  ACL_ROLE_OPTIONS.find((o) => o.value === role)?.label ?? role;

// Những việc được làm theo bộ quyền đã tick (đúng luật api: Share/rules.js, ACL_ROLE_ACTIONS, TASK_EXTEND_ROLES)
export const ABILITIES: {
  label: string;
  allowed: (roles: AclRole[]) => boolean;
}[] = [
  {
    label: "Xem công việc, đánh giá, thành viên",
    allowed: (r) => canDo(r, ACL_ACTION.READ),
  },
  {
    label: "Sửa công việc",
    allowed: (r) => isAllowed(r, access_rules.DATA_PAGES.EDIT),
  },
  {
    label: "Giao việc, duyệt việc",
    allowed: (r) => isAllowed(r, access_rules.DATA_PAGES.ADD),
  },
  { label: "Gia hạn", allowed: (r) => isAllowed(r, TASK_EXTEND_ROLES) },
  {
    label: "Xóa công việc",
    allowed: (r) => isAllowed(r, access_rules.DATA_PAGES.DELETE),
  },
  {
    label: "Thêm, sửa, khóa thành viên",
    allowed: (r) => canDo(r, ACL_ACTION.EDIT),
  },
  { label: "Xuất Excel", allowed: (r) => canDo(r, ACL_ACTION.EXPORT) },
];

// Ô tick cho từng quyền; chỉ Quản trị mới được cấp / gỡ quyền Quản trị (api cũng chặn)
export const roleCheckOptions = (canGrantAdmin: boolean): CheckBoxOption[] =>
  (ACL_ROLE_ORDER as readonly AclRole[]).map((role) => ({
    value: role,
    label: ROLE_BADGE[role].label,
    description:
      role === ACL_ROLE.ADMIN && !canGrantAdmin
        ? `${roleText(role)} – chỉ Quản trị mới cấp / gỡ được`
        : roleText(role),
    disabled: role === ACL_ROLE.ADMIN && !canGrantAdmin,
  }));
