import { useRef, type ChangeEvent } from "react";
import { TASK_FILE_RULES } from "@share/fields_task";
import { ACCEPT, checkFiles } from "./fileRules";
import { fmtSize } from "./taskUtils";

type Props = {
  label?: string;
  files: File[];
  onChange: (files: File[]) => void;
  error?: string;
  onError: (message: string) => void;
  disabled?: boolean;
};

// Ô chọn nhiều tệp (cộng dồn, bỏ tệp trùng tên + dung lượng), dùng cho giao việc và hoàn thành
export default function FilePicker({
  label = "Tệp đính kèm",
  files,
  onChange,
  error,
  onError,
  disabled,
}: Props) {
  const input = useRef<HTMLInputElement>(null);

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = ""; // chọn lại đúng tệp vừa bỏ vẫn nhận
    const key = (f: File) => `${f.name}|${f.size}`;
    const seen = new Set(files.map(key));
    const next = [...files, ...picked.filter((f) => !seen.has(key(f)))];
    const message = checkFiles(next);
    onError(message);
    if (!message) onChange(next);
  };
  const remove = (index: number) => {
    onChange(files.filter((_, i) => i !== index));
    onError("");
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-ink">{label}</span>
        <span className="text-xs text-muted">
          Tối đa {TASK_FILE_RULES.MAX_FILES} tệp, mỗi tệp ≤{" "}
          {TASK_FILE_RULES.MAX_SIZE_MB}MB
        </span>
      </div>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        onChange={pick}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={disabled || files.length >= TASK_FILE_RULES.MAX_FILES}
        className="w-full border border-dashed border-line px-4 py-3 text-sm text-brand-2 hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50"
      >
        📎 Chọn tệp (có thể chọn nhiều)
      </button>
      {files.length > 0 && (
        <ul className="mt-2 divide-y divide-line border border-line">
          {files.map((f, i) => (
            <li
              key={`${f.name}|${f.size}`}
              className="flex items-center gap-3 px-3 py-2 text-sm"
            >
              <span className="min-w-0 flex-1 truncate" title={f.name}>
                {f.name}
              </span>
              <span className="shrink-0 text-xs text-muted tabular-nums">
                {fmtSize(f.size)}
              </span>
              <button
                type="button"
                onClick={() => remove(i)}
                disabled={disabled}
                className="shrink-0 px-1.5 text-muted hover:bg-danger-soft hover:text-danger"
                aria-label={`Bỏ tệp ${f.name}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
