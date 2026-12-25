import type { ButtonHTMLAttributes } from "react";
import { isAllowed } from "@share/rules";
import type { AclAction, AclRole } from "@share/types";
import { useAuth } from "../../auth/useAuth";
import { noPermissionText } from "./aclText";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  action: AclAction;
  // Danh sách quyền được phép (vd access_rules.DATA_PAGES.ADD). Không truyền thì xét theo action
  roles?: readonly AclRole[];
};

// Nút theo quyền: có quyền thì sáng, không có quyền thì mờ + không bấm được + tooltip lý do
export default function AclButton({ action, roles, disabled, className = "", type = "button", ...rest }: Props) {
  const { user, can } = useAuth();
  const allowed = roles ? isAllowed(user?.acl_roles, roles) : can(action);

  if (allowed) return <button type={type} disabled={disabled} className={className} {...rest} />;

  return (
    <span title={noPermissionText(action)} className="inline-flex cursor-not-allowed">
      <button
        type={type}
        disabled
        aria-disabled
        className={`${className} pointer-events-none opacity-45 grayscale`}
        {...rest}
        onClick={undefined}
      />
    </span>
  );
}
