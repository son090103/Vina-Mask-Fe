import { useEffect, useRef, useState } from "react";

export type PickerPeriod = "MONTH" | "QUARTER" | "YEAR";

type Props = {
  period: PickerPeriod;
  value: string; // ngày đầu kỳ đang xem (yyyy-mm-dd)
  today: string; // yyyy-mm-dd, để đánh dấu kỳ hiện tại
  label: string; // chữ trên nút, vd "Tháng 12/2026"
  onSelect: (date: string) => void; // ngày đầu kỳ được chọn (yyyy-mm-dd)
};

const pad = (n: number) => String(n).padStart(2, "0");
const parts = (iso: string) =>
  iso.split("-").map(Number) as [number, number, number];
const YEARS_PER_PAGE = 12;

// Nút hiện kỳ đang xem; bấm vào mở bảng chọn nhanh tháng / quý / năm
export default function PeriodPicker({
  period,
  value,
  today,
  label,
  onSelect,
}: Props) {
  const [open, setOpen] = useState(false);
  const [selY, selM] = parts(value);
  const [nowY, nowM] = parts(today);
  // Năm đang xem trong bảng (tháng/quý) hoặc năm đầu trang (chọn năm)
  const [viewYear, setViewYear] = useState(selY);
  const boxRef = useRef<HTMLDivElement>(null);

  const toggle = () => {
    setViewYear(period === "YEAR" ? selY - (selY % YEARS_PER_PAGE) : selY);
    setOpen((v) => !v);
  };

  // Bấm ra ngoài hoặc Esc thì đóng
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (y: number, m: number) => {
    onSelect(`${y}-${pad(m)}-01`);
    setOpen(false);
  };

  const step = period === "YEAR" ? YEARS_PER_PAGE : 1;
  const heading =
    period === "YEAR"
      ? `${viewYear} – ${viewYear + YEARS_PER_PAGE - 1}`
      : `Năm ${viewYear}`;

  // Ô chọn: tháng 1–12, quý 1–4 hoặc 12 năm
  const items =
    period === "MONTH"
      ? Array.from({ length: 12 }, (_, i) => ({
          key: i + 1,
          text: `Tháng ${i + 1}`,
          selected: viewYear === selY && i + 1 === selM,
          current: viewYear === nowY && i + 1 === nowM,
          onClick: () => pick(viewYear, i + 1),
        }))
      : period === "QUARTER"
        ? Array.from({ length: 4 }, (_, i) => ({
            key: i + 1,
            text: `Quý ${i + 1}`,
            selected: viewYear === selY && i === Math.floor((selM - 1) / 3),
            current: viewYear === nowY && i === Math.floor((nowM - 1) / 3),
            onClick: () => pick(viewYear, i * 3 + 1),
          }))
        : Array.from({ length: YEARS_PER_PAGE }, (_, i) => ({
            key: viewYear + i,
            text: String(viewYear + i),
            selected: viewYear + i === selY,
            current: viewYear + i === nowY,
            onClick: () => pick(viewYear + i, 1),
          }));

  const navBtn =
    "grid size-8 place-items-center border border-line bg-white text-sm font-semibold hover:bg-app";

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Bấm để chọn kỳ"
        className="min-w-[130px] whitespace-nowrap border border-transparent px-2 py-1.5 text-center text-sm font-semibold hover:border-line hover:bg-app"
      >
        {label} <span className="text-xs text-muted">▾</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Chọn kỳ"
          className="absolute top-full left-1/2 z-30 mt-1 w-[280px] -translate-x-1/2 border border-line bg-white p-3 shadow-lg"
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              aria-label={period === "YEAR" ? "12 năm trước" : "Năm trước"}
              className={navBtn}
              onClick={() => setViewYear((y) => y - step)}
            >
              ‹
            </button>
            <span className="text-sm font-semibold">{heading}</span>
            <button
              type="button"
              aria-label={period === "YEAR" ? "12 năm sau" : "Năm sau"}
              className={navBtn}
              onClick={() => setViewYear((y) => y + step)}
            >
              ›
            </button>
          </div>

          <div
            className={`grid gap-1.5 ${period === "QUARTER" ? "grid-cols-2" : "grid-cols-3"}`}
          >
            {items.map((it) => (
              <button
                key={it.key}
                type="button"
                onClick={it.onClick}
                aria-pressed={it.selected}
                className={`border px-2 py-2 text-sm ${
                  it.selected
                    ? "border-brand-2 bg-brand-2 font-semibold text-white"
                    : it.current
                      ? "border-brand-2 font-semibold text-brand-2 hover:bg-brand-soft"
                      : "border-line hover:bg-app"
                }`}
              >
                {it.text}
              </button>
            ))}
          </div>

          <p className="mt-2 text-xs text-muted">
            Viền xanh: kỳ hiện tại · Nền xanh: kỳ đang xem
          </p>
        </div>
      )}
    </div>
  );
}
