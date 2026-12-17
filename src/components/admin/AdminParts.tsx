import type { ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toggleDateSort, type DateSort, type SortDir } from "@/lib/admin/views";
import { cn } from "@/lib/utils";

/** Shared building blocks for the Admin tabs: section header, filter toolbar, status pill and pager. */

export function PanelHeader({
  icon: Icon,
  title,
  description,
  actions,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-primary">
            <Icon className="size-4" />
          </span>
          <span className="truncate">{title}</span>
        </h2>
        {description && (
          <p className="mt-1 max-w-3xl text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap justify-end gap-2">{actions}</div>}
    </div>
  );
}

export function Toolbar({
  children,
  active,
  onReset,
}: {
  children: ReactNode;
  active: boolean;
  onReset: () => void;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 shadow-soft">
      <div className="flex flex-wrap items-end gap-3">
        {children}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 text-muted-foreground"
          disabled={!active}
          onClick={onReset}
        >
          <RotateCcw /> Xoá bộ lọc
        </Button>
      </div>
    </div>
  );
}

export function SearchField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="min-w-[220px] flex-[2] space-y-1">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Tìm kiếm
      </p>
      <div className="relative">
        <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
        <Input
          aria-label={label}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 pl-9"
        />
      </div>
    </div>
  );
}

export function FilterSelect<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: readonly (readonly [T, string])[];
}) {
  return (
    <div className="min-w-[160px] flex-1 space-y-1">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <Select value={value} onValueChange={(v) => onChange(v as T)}>
        <SelectTrigger aria-label={label} className="h-9">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([key, text]) => (
            <SelectItem key={key} value={key}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

const TONES = {
  success: "bg-success/12 text-success",
  warning: "bg-warning/25 text-warning-foreground",
  danger: "bg-destructive/10 text-destructive",
  info: "bg-secondary text-secondary-foreground",
  accent: "bg-accent/30 text-accent-foreground",
  muted: "bg-muted text-muted-foreground",
} as const;
export type Tone = keyof typeof TONES;

export function Pill({
  tone,
  children,
  className,
}: {
  tone: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Pager({
  label,
  unit,
  page,
  pageCount,
  start,
  end,
  total,
  onPage,
}: {
  label: string;
  unit: string;
  page: number;
  pageCount: number;
  start: number;
  end: number;
  total: number;
  onPage: (p: number) => void;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <p className="min-w-0 text-xs text-muted-foreground tabular">
        {total === 0
          ? `0 ${unit}`
          : `Hiển thị ${start}–${end} trong ${total.toLocaleString("vi-VN")} ${unit}`}
      </p>
      {pageCount > 1 && (
        <nav aria-label={label} className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="size-8"
            aria-label="Trang trước"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="px-2 text-xs font-medium tabular">
            Trang {page} / {pageCount}
          </span>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="size-8"
            aria-label="Trang sau"
            disabled={page >= pageCount}
            onClick={() => onPage(page + 1)}
          >
            <ChevronRight className="size-4" />
          </Button>
        </nav>
      )}
    </div>
  );
}

/** Header cell of a date or number column: click to sort one way, the other way, then back to the default order. */
export function SortTh({
  label,
  sortKey,
  sort,
  onSort,
  first = "desc",
  numeric = false,
  className,
}: {
  label: string;
  sortKey: string;
  sort: DateSort | null;
  onSort: (next: DateSort | null) => void;
  first?: SortDir;
  /** Number column: right-aligned, high-to-low first */
  numeric?: boolean;
  className?: string;
}) {
  const dir = sort?.key === sortKey ? sort.dir : null;
  const Icon = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ArrowUpDown;
  const state =
    dir === "desc"
      ? numeric
        ? "đang xếp từ cao đến thấp"
        : "đang xếp ngày muộn nhất trước"
      : dir === "asc"
        ? numeric
          ? "đang xếp từ thấp đến cao"
          : "đang xếp ngày sớm nhất trước"
        : "chưa sắp xếp";
  return (
    <th
      className={cn(numeric && "text-right", className)}
      aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"}
    >
      <button
        type="button"
        title={`Sắp xếp theo ${label.toLowerCase()} — ${state}`}
        aria-label={`Sắp xếp theo ${label.toLowerCase()}, ${state}`}
        onClick={() => onSort(toggleDateSort(sort, sortKey, first))}
        className={cn(
          "-mx-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1 uppercase hover:bg-background hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
          dir && "text-primary",
        )}
      >
        {label}
        <Icon className={cn("size-3.5", !dir && "opacity-50")} aria-hidden />
      </button>
    </th>
  );
}

export function EmptyRow({ children }: { children: ReactNode }) {
  return <p className="py-12 text-center text-sm text-muted-foreground">{children}</p>;
}

export const TIER_FILTER = [
  ["all", "Tất cả hạng"],
  ["member", "Thành viên"],
  ["silver", "Bạc"],
  ["gold", "Vàng"],
  ["vip", "Kim cương"],
] as const;
