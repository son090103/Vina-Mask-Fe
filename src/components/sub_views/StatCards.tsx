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

// Dãy ô thống kê, bấm vào một ô để lọc nhanh
export default function StatCards<K extends string>({ items, active, onSelect, className = "" }: Props<K>) {
  return (
    <div
      className={`grid grid-cols-2 border border-line bg-white py-3.5 md:grid-cols-(--stat-cols) ${className}`}
      style={{ "--stat-cols": `repeat(${items.length}, minmax(0, 1fr))` } as CSSProperties}
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onSelect?.(item.key)}
          aria-pressed={active === item.key}
          className={`border-line px-5 py-2 text-left transition-colors not-last:border-r hover:bg-[#f7faf8] ${
            active === item.key ? "bg-[#f0f7f2] shadow-[inset_0_-3px_0_var(--color-brand-2)]" : ""
          }`}
        >
          <b className={`mb-1 block text-2xl font-semibold ${item.colorClass ?? ""}`}>{item.value}</b>
          <span className="text-sm text-muted md:text-base">{item.label}</span>
        </button>
      ))}
    </div>
  );
}
