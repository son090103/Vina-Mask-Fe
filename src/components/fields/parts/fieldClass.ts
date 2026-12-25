export const inputClass = (invalid?: boolean, extra = "") =>
  `w-full border bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:ring-4 disabled:bg-app disabled:text-muted ${
    invalid
      ? "border-danger focus:border-danger focus:ring-danger/15"
      : "border-line focus:border-brand-2 focus:ring-brand-2/15"
  } ${extra}`;

export const errorId = (id: string) => `${id}-error`;
