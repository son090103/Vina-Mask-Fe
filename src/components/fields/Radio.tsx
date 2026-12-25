import type { BaseFieldProps, SelectOption } from "./parts/types";
import { errorId } from "./parts/fieldClass";

type Props = BaseFieldProps<string> & {
  options: readonly SelectOption[];
  inline?: boolean;
};

export default function Radio({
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
  inline = true,
}: Props) {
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
      <div className={inline ? "flex flex-wrap gap-2" : "flex flex-col gap-2"}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              className={`flex cursor-pointer items-center gap-2 border px-3.5 py-2 text-sm transition ${
                checked
                  ? "border-brand-2 bg-brand-soft font-semibold text-brand-2"
                  : "border-line bg-white text-ink hover:bg-app"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                disabled={disabled}
                className="accent-brand-2"
              />
              {option.label}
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
