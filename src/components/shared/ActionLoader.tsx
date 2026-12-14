"use client";

export function ActionLoader({
  active,
  label,
}: {
  active: boolean;
  label?: string;
}) {
  if (!active) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print border-b border-[#DDD6FE] bg-[#F5F3FF] px-4 py-2"
    >
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#4C1D95]">
          {label || "Processing governance action..."}
        </span>
        <div className="h-1.5 w-36 overflow-hidden rounded-full bg-[#DDD6FE]">
          <div className="vi-progress-indeterminate h-full w-1/2 rounded-full bg-[#5B21B6]" />
        </div>
      </div>
    </div>
  );
}
