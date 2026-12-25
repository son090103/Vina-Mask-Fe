import type { ReactNode } from "react";
import type { BaseFieldProps, SelectOption } from "./parts/types";
import { errorId } from "./parts/fieldClass";

export type CheckBoxOption = SelectOption & {
  description?: ReactNode; // dòng mô tả nhỏ dưới nhãn
  disabled?: boolean; // khóa riêng 1 ô
};

type Props = BaseFieldProps<string[]> & {
  options: readonly CheckBoxOption[];
};

// Chọn nhiều giá trị bằng ô tick (field type "multiselect"); giữ thứ tự theo options
export default function CheckBoxGroup({
  name,
  label,
  value,
  onChange,
  error,
  hint,
  required,
  disabled,
  className = "",
  options,
}: Props) {
  const toggle = (v: string, checked: boolean) =>
    onChange(
      options
        .map((o) => o.value)
        .filter((o) => (o === v ? checked : value.includes(o))),
    );

  return (
    <fieldset
      className={className}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? errorId(name) : undefined}
    >
      {label && (
        <legend className="mb-1.5 text-sm font-semibold text-ink">
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </legend>
      )}
      <div className="flex flex-col gap-2">
        {options.map((option) => {
          const checked = value.includes(option.value);
          const off = disabled || option.disabled;
          return (
            <label
              key={option.value}
              className={`flex items-start gap-2.5 border px-3.5 py-2.5 text-sm transition ${
                off ? "cursor-not-allowed opacity-60" : "cursor-pointer"
              } ${
                checked
                  ? "border-brand-2 bg-brand-soft"
                  : "border-line bg-white hover:bg-app"
              }`}
            >
              <input
                type="checkbox"
                name={name}
                value={option.value}
                checked={checked}
                onChange={(e) => toggle(option.value, e.target.checked)}
                disabled={off}
                className="mt-0.5 size-[18px] shrink-0 cursor-pointer accent-brand-2 disabled:cursor-not-allowed"
              />
              <span>
                <span
                  className={`block font-semibold ${checked ? "text-brand-2" : "text-ink"}`}
                >
                  {option.label}
                </span>
                {option.description && (
                  <span className="mt-0.5 block text-xs text-muted">
                    {option.description}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={errorId(name)} className="mt-1 text-sm text-danger">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-sm text-muted">{hint}</p>
      )}
    </fieldset>
  );
}
