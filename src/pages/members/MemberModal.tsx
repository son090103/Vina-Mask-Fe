import { useMemo } from "react";
import { FIELDS_USER } from "@share/fields_user";
import FormField from "../../components/FormField";
import { CheckBoxGroup } from "../../components/fields";
import FormModal from "../../components/modals/FormModal";
import { useFormController } from "../../hooks/useFormController";
import { memberApi, type Member, type MemberInput } from "../../api/members";
import { roleCheckOptions } from "./roles";

type Props = {
  member: Member | null; // null = thêm mới
  isSelf: boolean; // đang sửa chính mình: không tự khóa (api cũng chặn)
  canGrantAdmin: boolean; // người đang thao tác có quyền Quản trị
  onSaved: (member: Member, created: boolean) => void;
  onClose: () => void;
};

const SELF_LOCKED = ["is_active"];
// Sửa: quyền chỉnh ở popup riêng (bấm vào cột Quyền), form này không gửi quyền
const ROLES_FIELD = "acl_roles";

export default function MemberModal({
  member,
  isSelf,
  canGrantAdmin,
  onSaved,
  onClose,
}: Props) {
  const mode = member ? "update" : "create";
  const fields = useMemo(
    () =>
      FIELDS_USER.filter(
        (f) =>
          !(isSelf && SELF_LOCKED.includes(f.name)) &&
          !(member && f.name === ROLES_FIELD),
      ),
    [isSelf, member],
  );

  const form = useFormController({
    fields,
    mode,
    initial: member,
    onSubmit: async (values) => {
      const body = { ...values } as MemberInput;
      if (member && !body.password) delete body.password; // để trống = giữ mật khẩu cũ
      const saved = member
        ? await memberApi.update(member.id, body)
        : await memberApi.create(body);
      onSaved(saved, !member);
    },
  });

  return (
    <FormModal
      title={member ? "Sửa thành viên" : "Thêm thành viên"}
      description={
        member
          ? isSelf
            ? "Tài khoản của bạn – không thể tự khóa"
            : "Cập nhật thông tin và trạng thái tài khoản (quyền: bấm vào cột Quyền)"
          : "Tạo tài khoản đăng nhập cho thành viên mới"
      }
      submitLabel={member ? "Lưu thay đổi" : "Thêm thành viên"}
      submitting={form.submitting}
      formError={form.formError}
      onSubmit={form.handleSubmit}
      onClose={onClose}
    >
      {form.formFields.map((field, i) =>
        field.name === ROLES_FIELD ? (
          <CheckBoxGroup
            key={field.name}
            name={field.name}
            label={field.label}
            hint="Tick nhiều quyền được; quyền thực tế là gộp tất cả các quyền đã tick"
            value={(form.values[field.name] as string[]) ?? []}
            onChange={(value) => form.setValue(field.name, value)}
            options={roleCheckOptions(canGrantAdmin)}
            error={form.errors[field.name]}
          />
        ) : (
          <FormField
            key={field.name}
            field={field}
            mode={mode}
            autoFocus={i === 0}
            value={form.values[field.name]}
            onChange={(value) => form.setValue(field.name, value)}
            error={form.errors[field.name]}
          />
        ),
      )}
    </FormModal>
  );
}
