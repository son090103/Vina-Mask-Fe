import { errorId, inputClass } from "./parts/fieldClass";
import FieldWrapper from "./parts/FieldWrapper";
import type { BaseFieldProps } from "./parts/types";

type Props = BaseFieldProps<string> & { rows?: number };

export default function TextArea({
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
  rows = 3,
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
      <textarea
        id={name}
        name={name}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId(name) : undefined}
        className={inputClass(Boolean(error), "resize-y")}
      />
    </FieldWrapper>
  );
}
