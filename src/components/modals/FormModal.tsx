import type { FormEvent, ReactNode } from "react";
import { btnPrimary, btnSecondary, spinner } from "./buttons";
import Modal from "./Modal";

type Props = {
  title: string;
  description?: string;
  size?: "sm" | "md" | "lg";
  submitLabel?: string;
  submitting?: boolean;
  formError?: string;
  onSubmit: (event: FormEvent) => void;
  onClose: () => void;
  children: ReactNode;
};

// Modal có form: nội dung cuộn được, chân modal có nút Hủy / Lưu
export default function FormModal({
  title,
  description,
  size,
  submitLabel = "Lưu",
  submitting,
  formError,
  onSubmit,
  onClose,
  children,
}: Props) {
  return (
    <Modal title={title} description={description} size={size} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="space-y-4 overflow-y-auto px-4 py-4 md:px-6 md:py-5">
          {children}
          {formError && (
            <p
              role="alert"
              className="border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger"
            >
              {formError}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-line bg-app/60 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:px-6 md:py-4 max-md:[&>*]:flex-1">
          <button type="button" onClick={onClose} disabled={submitting} className={btnSecondary}>
            Hủy
          </button>
          <button type="submit" disabled={submitting} className={btnPrimary}>
            {submitting && <span className={spinner} />}
            {submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
