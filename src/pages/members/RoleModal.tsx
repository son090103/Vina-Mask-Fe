import { useState, type FormEvent } from "react";
import { toAclRoles } from "@share/constants";
import type { AclRole } from "@share/types";
import { CheckBoxGroup } from "../../components/fields";
import FormModal from "../../components/modals/FormModal";
import { ApiError } from "../../libs/ajax";
import { memberApi, type Member } from "../../api/members";
import { ABILITIES, roleCheckOptions } from "./roles";

type Props = {
  member: Member;
  canGrantAdmin: boolean; // người đang thao tác có quyền Quản trị
  onSaved: (member: Member) => void;
  onClose: () => void;
};

// Popup tick chọn các quyền của 1 thành viên (1 người có thể có nhiều quyền, quyền thực tế = gộp lại)
export default function RoleModal({
  member,
  canGrantAdmin,
  onSaved,
  onClose,
}: Props) {
  const [roles, setRoles] = useState<string[]>(member.acl_roles);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const abilities = ABILITIES.filter((a) => a.allowed(roles as AclRole[]));
  const unchanged =
    toAclRoles(roles as AclRole[]).join() === member.acl_roles.join();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (unchanged) return onClose();
    setSubmitting(true);
    setError("");
    try {
      onSaved(
        await memberApi.update(member.id, { acl_roles: roles as AclRole[] }),
      );
    } catch (err) {
      const fieldError =
        err instanceof ApiError ? err.errors.acl_roles : undefined;
      setError(
        fieldError ?? (err instanceof Error ? err.message : "Lưu thất bại"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      title="Phân quyền"
      description={`${member.full_name} (${member.email})`}
      submitLabel="Lưu quyền"
      submitting={submitting}
      formError={error}
      onSubmit={submit}
      onClose={onClose}
    >
      <CheckBoxGroup
        name="acl_roles"
        label="Quyền"
        hint="Tick nhiều quyền được; quyền thực tế là gộp tất cả các quyền đã tick"
        value={roles}
        onChange={setRoles}
        options={roleCheckOptions(canGrantAdmin)}
        disabled={submitting}
      />
      <div className="border border-line bg-app/60 px-4 py-3 text-sm">
        <span className="font-semibold text-ink">Được phép: </span>
        {abilities.length ? (
          <span className="text-ink">
            {abilities.map((a) => a.label).join(", ")}
          </span>
        ) : (
          <span className="text-danger">
            Không có quyền nào – chỉ xem và làm các việc được giao cho mình
          </span>
        )}
      </div>
    </FormModal>
  );
}
