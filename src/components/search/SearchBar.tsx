type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
};

export default function SearchBar({ value, onChange, placeholder = "Tìm kiếm…", className = "" }: Props) {
  return (
    <div className={`relative ${className}`}>
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      >
        <circle cx="8.5" cy="8.5" r="5.5" />
        <path d="m13 13 4 4" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full border border-line bg-white py-1.5 pr-8 pl-9 text-sm outline-none transition focus:border-brand-2 focus:ring-4 focus:ring-brand-2/15 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Xóa tìm kiếm"
          className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center text-lg leading-none text-muted hover:bg-app hover:text-ink"
        >
          ×
        </button>
      )}
    </div>
  );
}
