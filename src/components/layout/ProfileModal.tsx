import { useState, type FormEvent } from "react";
import { useDispatch } from "react-redux";
import { authApi, type Me } from "../../api/auth";
import { ApiError } from "../../libs/ajax";
import type { AppDispatch } from "../../store";
import { sessionLoaded } from "../../store/authSlice";
import { Input, Password } from "../fields";
import FormModal from "../modals/FormModal";

type Props = {
  user: Me;
  onClose: () => void;
  onSaved: (message: string) => void;
};

// Hồ sơ của tôi: đổi tên hiển thị, đổi mật khẩu (phải nhập mật khẩu hiện tại)
export default function ProfileModal({ user, onClose, onSaved }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const [fullName, setFullName] = useState(user.full_name);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError("");
    const name = fullName.trim();
    const changePassword = Boolean(current || next || confirm);
    const errs: Record<string, string> = {};
    if (!name) errs.full_name = "Họ và tên là bắt buộc";
    if (changePassword) {
      if (!current) errs.current_password = "Vui lòng nhập mật khẩu hiện tại";
      if (next.length < 8) errs.new_password = "Mật khẩu mới tối thiểu 8 ký tự";
      if (confirm !== next) errs.confirm = "Mật khẩu nhập lại không khớp";
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (name === user.full_name && !changePassword) return onClose();

    setSubmitting(true);
    try {
      const me = await authApi.updateProfile({
        ...(name !== user.full_name && { full_name: name }),
        ...(changePassword && {
          current_password: current,
          new_password: next,
        }),
      });
      dispatch(sessionLoaded(me));
      onSaved(changePassword ? "Đã đổi mật khẩu" : "Đã cập nhật hồ sơ");
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length)
        setErrors(err.errors);
      else setFormError(err instanceof Error ? err.message : "Lưu thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      title="Hồ sơ của tôi"
      description={user.email}
      submitLabel="Lưu"
      submitting={submitting}
      formError={formError}
      onSubmit={submit}
      onClose={onClose}
    >
      <Input
        name="full_name"
        label="Họ và tên"
        required
        value={fullName}
        onChange={setFullName}
        error={errors.full_name}
        autoFocus
      />
      <fieldset className="space-y-4 border-t border-line pt-4">
        <legend className="pr-2 text-sm font-semibold text-ink">
          Đổi mật khẩu{" "}
          <span className="font-normal text-muted">
            (để trống nếu không đổi)
          </span>
        </legend>
        <Password
          name="current_password"
          label="Mật khẩu hiện tại"
          autoComplete="current-password"
          placeholder=""
          value={current}
          onChange={setCurrent}
          error={errors.current_password}
        />
        <Password
          name="new_password"
          label="Mật khẩu mới"
          placeholder="Tối thiểu 8 ký tự"
          value={next}
          onChange={setNext}
          error={errors.new_password}
        />
        <Password
          name="confirm"
          label="Nhập lại mật khẩu mới"
          placeholder=""
          value={confirm}
          onChange={setConfirm}
          error={errors.confirm}
        />
      </fieldset>
    </FormModal>
  );
}
