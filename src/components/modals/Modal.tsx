import { useEffect, useRef, type ReactNode } from "react";

const SIZES = {
  sm: "max-w-[420px]",
  md: "max-w-[520px]",
  lg: "max-w-[720px]",
};

type Props = {
  title: string;
  description?: string;
  size?: keyof typeof SIZES;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
};

// Khung modal chung: nền mờ, tiêu đề, nút ×, đóng bằng Esc hoặc bấm ra ngoài
export default function Modal({ title, description, size = "md", onClose, footer, children }: Props) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] md:items-center md:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={`flex max-h-[calc(100svh-2rem)] w-full ${SIZES[size]} flex-col overflow-hidden bg-white shadow-2xl max-md:max-h-[92svh] max-md:max-w-none max-md:rounded-t-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-3.5 md:px-6 md:py-4">
          <div>
            <h2 id="modal-title" className="text-lg font-semibold text-ink">
              {title}
            </h2>
            {description && <p className="text-sm text-muted">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="grid size-9 shrink-0 place-items-center text-2xl leading-none text-muted hover:bg-app hover:text-ink"
          >
            ×
          </button>
        </div>

        {children}

        {footer && (
          <div className="flex justify-end gap-2.5 border-t border-line bg-app/60 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:px-6 md:py-4 max-md:[&>*]:flex-1">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
