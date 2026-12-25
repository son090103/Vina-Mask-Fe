import { useMemo } from "react";
import { ACL_ACTION } from "@share/constants";
import { isAllowed } from "@share/rules";
import type { AclRole } from "@share/types";
import { useAuth } from "../auth/useAuth";

type PageRules = Partial<Record<"READ" | "ADD" | "EDIT" | "DELETE", readonly AclRole[]>>;

// Quyền của user đang đăng nhập (bảng permissions, lấy lúc login qua /api/auth/me)
// useAcl()                          -> theo ACL_ROLE_ACTIONS (Share/constants.js)
// useAcl(access_rules.DATA_PAGES)   -> theo access_rules (Share/rules.js), giống api
export function useAcl(rules?: PageRules) {
  const { user, can } = useAuth();
  const aclRoles = user?.acl_roles;

  return useMemo(() => {
    const check = (key: keyof PageRules) => {
      const roles = rules?.[key];
      return roles ? isAllowed(aclRoles, roles) : can(ACL_ACTION[key]);
    };
    return {
      aclRoles,
      can,
      canRead: check("READ"),
      canAdd: check("ADD"),
      canEdit: check("EDIT"),
      canDelete: check("DELETE"),
      canExport: can(ACL_ACTION.EXPORT),
    };
  }, [aclRoles, can, rules]);
}
