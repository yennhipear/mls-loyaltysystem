import type { ReactNode } from "react";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

/** Bottom sheet scoped to the phone frame (absolute, not portal). */
export function PhoneSheet({
  open,
  onClose,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-40 flex items-end">
      <button aria-label="Đóng" onClick={onClose} className="absolute inset-0 animate-in fade-in bg-foreground/40" />
      <div
        className={cn(
          "relative max-h-[88%] w-full overflow-y-auto rounded-t-3xl bg-card p-5 pb-7 shadow-elevated animate-in slide-in-from-bottom duration-300",
          className,
        )}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
        <button onClick={onClose} aria-label="Đóng" className="absolute right-4 top-4 text-muted-foreground hover:text-foreground">
          <X className="size-5" />
        </button>
        {children}
      </div>
    </div>
  );
}

/** Deterministic faux-QR built from a member code (visual only). */
export function FauxQr({ value, className }: { value: string; className?: string }) {
  const size = 21;
  let h = 2166136261;
  for (const ch of value) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const cells: boolean[] = [];
  for (let i = 0; i < size * size; i++) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    cells.push((h >>> 0) % 2 === 0);
  }
  const finder = (x: number, y: number) => {
    const inBox = (ox: number, oy: number) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7;
    const origins: [number, number][] = [
      [0, 0],
      [size - 7, 0],
      [0, size - 7],
    ];
    for (const [ox, oy] of origins) {
      if (inBox(ox, oy)) {
        const dx = x - ox;
        const dy = y - oy;
        const ring = Math.min(dx, dy, 6 - dx, 6 - dy);
        return ring === 0 || ring >= 2;
      }
    }
    return null;
  };
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} shapeRendering="crispEdges">
      {cells.map((on, i) => {
        const x = i % size;
        const y = Math.floor(i / size);
        const f = finder(x, y);
        const fill = f === null ? on : f;
        return fill ? <rect key={i} x={x} y={y} width={1} height={1} className="fill-foreground" /> : null;
      })}
    </svg>
  );
}
