import type { CSSProperties } from "react";

export type StatItem<K extends string> = {
  key: K;
  value: number;
  label: string;
  colorClass?: string;
};

type Props<K extends string> = {
  items: StatItem<K>[];
  active?: K;
  onSelect?: (key: K) => void;
  className?: string;
};

// Dãy ô thống kê, bấm vào một ô để lọc nhanh (điện thoại: 1 hàng vuốt ngang)
export default function StatCards<K extends string>({ items, active, onSelect, className = "" }: Props<K>) {
  return (
    <div
      className={`flex overflow-x-auto border border-line bg-white py-2 [scrollbar-width:none] md:grid md:grid-cols-(--stat-cols) md:py-3.5 ${className}`}
      style={{ "--stat-cols": `repeat(${items.length}, minmax(0, 1fr))` } as CSSProperties}
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onSelect?.(item.key)}
          aria-pressed={active === item.key}
          className={`min-w-[31%] shrink-0 border-line px-4 py-1.5 text-left transition-colors not-last:border-r hover:bg-[#f7faf8] md:min-w-0 md:px-5 md:py-2 ${
            active === item.key ? "bg-[#f0f7f2] shadow-[inset_0_-3px_0_var(--color-brand-2)]" : ""
          }`}
        >
          <b className={`block text-xl font-semibold md:mb-1 md:text-2xl ${item.colorClass ?? ""}`}>{item.value}</b>
          <span className="whitespace-nowrap text-[13px] text-muted md:whitespace-normal md:text-base">{item.label}</span>
        </button>
      ))}
    </div>
  );
}
