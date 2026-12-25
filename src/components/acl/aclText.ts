import type { AclAction } from "@share/types";

const ACTION_LABEL: Record<AclAction, string> = {
  READ: "xem",
  ADD: "thêm",
  EDIT: "sửa",
  DELETE: "xóa",
  EXPORT: "xuất file",
};

export const noPermissionText = (action: AclAction) =>
  `Bạn không có quyền ${ACTION_LABEL[action] ?? action}`;
