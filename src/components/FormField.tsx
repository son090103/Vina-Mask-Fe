import type { Field, FormMode } from "@share/types";
import { useSelectOptions } from "../hooks/useSelectOptions";
import { CheckBox, CheckBoxGroup, DateTime, Input, Password, Select, TextArea } from "./fields";

type Props = {
  field: Field;
  value: unknown;
  onChange: (value: unknown) => void;
  error?: string;
  mode?: FormMode;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
};

const asString = (value: unknown) => (value == null ? "" : String(value));

function SelectField({ field, value, onChange, error, disabled, autoFocus, className }: Props) {
  const { options, loading } = useSelectOptions(field);
  return (
    <Select
      name={field.name}
      label={field.label}
      required={field.required}
      value={asString(value)}
      onChange={onChange}
      options={options}
      loading={loading}
      placeholder={`— Chọn ${field.label.toLowerCase()} —`}
      error={error}
      disabled={disabled}
      autoFocus={autoFocus}
      className={className}
    />
  );
}

// Nhận 1 Field (Share/fields_*.js) và tự chọn đúng ô nhập theo field.type
export default function FormField(props: Props) {
  const { field, value, onChange, error, mode = "create", disabled, autoFocus, className } = props;
  const common = {
    name: field.name,
    label: field.label,
    required: field.required,
    error,
    disabled,
    autoFocus,
    className,
  };

  switch (field.type) {
    case "select":
      return <SelectField {...props} />;
    case "multiselect":
      return (
        <CheckBoxGroup
          {...common}
          options={field.select?.options ?? []}
          value={Array.isArray(value) ? value.map(String) : []}
          onChange={onChange}
        />
      );
    case "boolean":
      return <CheckBox {...common} value={Boolean(value)} onChange={onChange} />;
    case "password":
      return (
        <Password
          {...common}
          required={field.required && mode === "create"}
          hint={mode === "update" ? "Để trống nếu không đổi mật khẩu" : undefined}
          // Sửa: không dùng dấu chấm làm gợi ý (trông như đã có sẵn mật khẩu)
          placeholder={mode === "update" ? "Nhập mật khẩu mới nếu muốn đổi" : undefined}
          value={asString(value)}
          onChange={onChange}
        />
      );
    case "textarea":
      return <TextArea {...common} value={asString(value)} onChange={onChange} />;
    case "date":
      return <DateTime {...common} value={asString(value)} onChange={onChange} />;
    case "datetime":
      return <DateTime {...common} withTime value={asString(value)} onChange={onChange} />;
    case "email":
      return <Input {...common} type="email" value={asString(value)} onChange={onChange} />;
    default:
      return <Input {...common} value={asString(value)} onChange={onChange} />;
  }
}
