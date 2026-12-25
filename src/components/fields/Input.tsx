import { errorId, inputClass } from "./parts/fieldClass";
import FieldWrapper from "./parts/FieldWrapper";
import type { BaseFieldProps } from "./parts/types";

type Props = BaseFieldProps<string> & {
  type?: "text" | "email" | "number" | "tel";
};

export default function Input({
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
  type = "text",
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
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId(name) : undefined}
        className={inputClass(Boolean(error))}
      />
    </FieldWrapper>
  );
}
