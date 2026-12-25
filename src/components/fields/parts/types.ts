import type { SelectOption } from "@share/types";

export type { SelectOption };

export type BaseFieldProps<T> = {
  name: string;
  label?: string;
  value: T;
  onChange: (value: T) => void;
  error?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
};
