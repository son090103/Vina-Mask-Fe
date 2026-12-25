import { errorId, inputClass } from "./parts/fieldClass";
import FieldWrapper from "./parts/FieldWrapper";
import type { BaseFieldProps, SelectOption } from "./parts/types";

type Props = BaseFieldProps<string> & {
  options: readonly SelectOption[];
  loading?: boolean;
};

export default function Select({
  name,
  label,
  value,
  onChange,
  error,
  hint,
  required,
  disabled,
  placeholder,
  autoFocus,
  className,
  options,
  loading,
}: Props) {
  return (
    <FieldWrapper
      id={name}
      label={label}
      required={required}
      error={error}
      hint={hint}
      className={className}
    >
      <select
        id={name}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled || loading}
        autoFocus={autoFocus}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId(name) : undefined}
        className={inputClass(Boolean(error))}
      >
        {(placeholder || loading) && (
          <option value="">{loading ? "Đang tải…" : placeholder}</option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldWrapper>
  );
}
