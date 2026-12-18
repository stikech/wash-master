import { BRAND_NAME } from "@/lib/brand";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="4" />
          <path d="M8.5 9.5h7" />
          <path d="M8.5 13h4.5" />
          <circle cx="15.5" cy="14.5" r="1.25" fill="currentColor" stroke="none" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[17px] font-bold tracking-tight text-foreground">
            {BRAND_NAME}
          </span>
          <span className="mt-0.5 text-[11px] font-medium text-muted-foreground">
            Прачечная ковров
          </span>
        </span>
      )}
    </span>
  );
}
