import { useMemo, useState, type FormEvent } from "react";
import { validateFields } from "@share/fields";
import type { Field, FormMode, ValidationResult } from "@share/types";
import { ApiError } from "../libs/ajax";

export type FormValues = Record<string, unknown>;

type Options = {
  fields: readonly Field[];
  mode?: FormMode;
  initial?: FormValues | null;
  // Kiểm tra thêm ngoài quy tắc của fields (vd: ngày kết thúc >= ngày bắt đầu)
  validate?: (values: FormValues) => Record<string, string>;
  onSubmit: (values: FormValues) => unknown | Promise<unknown>;
};

export const isInForm = (field: Field, mode: FormMode) =>
  !field.readonly && (field.inForm === "both" || field.inForm === mode);

const emptyValue = (field: Field) => (field.type === "boolean" ? false : "");

// Quản lý form theo danh sách Field (Share/fields_*.js):
// giá trị, lỗi từng ô, kiểm tra bằng validateFields, submit và hiện lỗi api trả về
export function useFormController({
  fields,
  mode = "create",
  initial,
  validate,
  onSubmit,
}: Options) {
  const formFields = useMemo(
    () => fields.filter((field) => isInForm(field, mode)),
    [fields, mode],
  );

  const [values, setValues] = useState<FormValues>(() => {
    const result: FormValues = {};
    for (const field of formFields) {
      const fromInitial = initial?.[field.name];
      const fallback = mode === "create" ? field.defaultValue : undefined;
      // Sửa thì không hiện lại mật khẩu
      const value =
        field.type === "password" ? "" : (fromInitial ?? fallback ?? emptyValue(field));
      result[field.name] =
        typeof value === "number" && field.type === "select" ? String(value) : value;
    }
    return result;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const setValue = (name: string, value: unknown) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    setFormError("");

    const result = validateFields(fields, values, { mode }) as ValidationResult;
    const allErrors = { ...(validate?.(values) ?? {}), ...result.errors };
    setErrors(allErrors);
    if (Object.keys(allErrors).length) return;

    setSubmitting(true);
    try {
      await onSubmit(result.values);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors);
      else setFormError(err instanceof Error ? err.message : "Lưu thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  return {
    formFields,
    values,
    setValue,
    errors,
    setErrors,
    formError,
    submitting,
    handleSubmit,
  };
}
