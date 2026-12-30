import type { ReactNode } from "react";
import { btnDanger, btnPrimary, btnSecondary, spinner } from "./buttons";
import Modal from "./Modal";

type Props = {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

// Hỏi xác nhận trước khi làm việc quan trọng (xóa, khóa tài khoản...)
export default function ConfirmModal({
  title,
  message,
  confirmLabel = "Xác nhận",
  danger,
  loading,
  onConfirm,
  onClose,
}: Props) {
  return (
    <Modal
      title={title}
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={loading} className={btnSecondary}>
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            autoFocus
            className={danger ? btnDanger : btnPrimary}
          >
            {loading && <span className={spinner} />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="px-4 py-4 md:px-6 md:py-5 text-sm text-ink">{message}</div>
    </Modal>
  );
}
