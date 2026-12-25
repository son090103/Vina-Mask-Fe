import { useState } from "react";
import { errorId, inputClass } from "./parts/fieldClass";
import FieldWrapper from "./parts/FieldWrapper";
import type { BaseFieldProps } from "./parts/types";

type Props = BaseFieldProps<string> & {
  autoComplete?: "current-password" | "new-password";
};

export default function Password({
  name,
  label,
  value,
  onChange,
  error,
  hint,
  required,
  disabled,
  placeholder = "••••••••",
  autoFocus,
  className,
  autoComplete = "new-password",
}: Props) {
  const [show, setShow] = useState(false);

  return (
    <FieldWrapper
      id={name}
      label={label}
      required={required}
      error={error}
      hint={hint}
      className={className}
    >
      <div className="relative">
        <input
          id={name}
          name={name}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder={placeholder}
          autoFocus={autoFocus}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId(name) : undefined}
          className={inputClass(Boolean(error), "pr-16")}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          className="absolute inset-y-0 right-2 my-auto h-8 px-2.5 text-sm font-semibold text-brand-2 hover:bg-brand-soft"
        >
          {show ? "Ẩn" : "Hiện"}
        </button>
      </div>
    </FieldWrapper>
  );
}
