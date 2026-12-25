import { errorId, inputClass } from "./parts/fieldClass";
import FieldWrapper from "./parts/FieldWrapper";
import type { BaseFieldProps } from "./parts/types";

// value: "yyyy-mm-dd" (chỉ ngày) hoặc "yyyy-mm-ddThh:mm" (withTime)
type Props = BaseFieldProps<string> & {
  withTime?: boolean;
  min?: string;
  max?: string;
};

export default function DateTime({
  name,
  label,
  value,
  onChange,
  error,
  hint,
  required,
  disabled,
  autoFocus,
  className,
  withTime,
  min,
  max,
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
      <input
        id={name}
        name={name}
        type={withTime ? "datetime-local" : "date"}
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId(name) : undefined}
        className={inputClass(Boolean(error))}
      />
    </FieldWrapper>
  );
}
