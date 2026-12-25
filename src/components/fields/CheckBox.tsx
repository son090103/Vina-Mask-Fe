import { errorId } from "./parts/fieldClass";
import type { BaseFieldProps } from "./parts/types";

export default function CheckBox({
  name,
  label,
  value,
  onChange,
  error,
  hint,
  disabled,
  className = "",
}: BaseFieldProps<boolean>) {
  return (
    <div className={className}>
      <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-ink">
        <input
          id={name}
          name={name}
          type="checkbox"
          checked={value}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId(name) : undefined}
          className="size-[18px] cursor-pointer accent-brand-2"
        />
        <span className="font-semibold">{label}</span>
      </label>
      {error ? (
        <p id={errorId(name)} className="mt-1 text-sm text-danger">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-sm text-muted">{hint}</p>
      )}
    </div>
  );
}
