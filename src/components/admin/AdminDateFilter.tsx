import { useState } from "react";
import { vi } from "date-fns/locale";
import { CalendarDays, ChevronDown, RotateCcw } from "lucide-react";
import type { DateRange } from "react-day-picker";

import { FilterSelect } from "@/components/admin/AdminParts";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  PERIOD_LABELS,
  type AdminDateFilter as DateFilterValue,
  type Period,
} from "@/lib/admin/views";
import { cn } from "@/lib/utils";

const MODES = [
  ["period", "Mốc nhanh"],
  ["month", "Năm / tháng"],
  ["range", "Khoảng ngày"],
] as const;
type Mode = (typeof MODES)[number][0];

const PERIOD_OPTIONS = Object.entries(PERIOD_LABELS) as [Period, string][];
const MONTH_OPTIONS = [
  ["all", "Cả năm"],
  ...Array.from({ length: 12 }, (_, i) => [String(i + 1), `Tháng ${i + 1}`] as const),
] as const;

const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const displayDay = (key: string) => key.split("-").reverse().join("/");

function dateFromDayKey(key: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return undefined;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
}

function rangeFromValue(value: DateFilterValue): DateRange | undefined {
  if (value.mode !== "range") return undefined;
  const from = dateFromDayKey(value.from);
  if (!from) return undefined;
  const to = value.to ? dateFromDayKey(value.to) : undefined;
  return to ? { from, to } : { from };
}

export function adminDateFilterLabel(value: DateFilterValue) {
  if (value.mode === "month") {
    return value.month === null ? `Năm ${value.year}` : `Tháng ${value.month}/${value.year}`;
  }
  if (value.mode === "range") {
    return `${displayDay(value.from)} – ${displayDay(value.to ?? value.from)}`;
  }
  return PERIOD_LABELS[value.period];
}

/** Calendar filter with quick periods, a year/month mode and an inclusive day range. */
export function AdminDateFilter({
  value,
  onChange,
  years,
  referenceDate,
}: {
  value: DateFilterValue;
  onChange: (value: DateFilterValue) => void;
  years: readonly number[];
  referenceDate: Date;
}) {
  const referenceYear = referenceDate.getFullYear();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>(value.mode);
  const [draftPeriod, setDraftPeriod] = useState<Period>(
    value.mode === "period" ? value.period : "all",
  );
  const [draftYear, setDraftYear] = useState(
    value.mode === "month" ? String(value.year) : String(referenceYear),
  );
  const [draftMonth, setDraftMonth] = useState(
    value.mode === "month" && value.month !== null ? String(value.month) : "all",
  );
  const [draftRange, setDraftRange] = useState<DateRange | undefined>(() =>
    rangeFromValue(value),
  );

  const yearOptions = (years.length > 0 ? years : [referenceYear]).map((year) => {
    const key = String(year);
    return [key, key] as const;
  });
  const numericYears = yearOptions.map(([year]) => Number(year));
  const firstMonth = new Date(Math.min(...numericYears), 0, 1);
  const lastMonth = new Date(Math.max(...numericYears), 11, 1);
  const label = adminDateFilterLabel(value);
  const isFiltered = value.mode !== "period" || value.period !== "all";

  const syncDraft = () => {
    setMode(value.mode);
    setDraftPeriod(value.mode === "period" ? value.period : "all");
    setDraftYear(value.mode === "month" ? String(value.year) : String(referenceYear));
    setDraftMonth(value.mode === "month" && value.month !== null ? String(value.month) : "all");
    setDraftRange(rangeFromValue(value));
  };

  const apply = () => {
    if (mode === "period") onChange({ mode, period: draftPeriod });
    if (mode === "month") {
      onChange({
        mode,
        year: Number(draftYear),
        month: draftMonth === "all" ? null : Number(draftMonth),
      });
    }
    if (mode === "range") {
      if (!draftRange?.from) return;
      const from = dayKey(draftRange.from);
      onChange(
        draftRange.to
          ? { mode, from, to: dayKey(draftRange.to) }
          : { mode, from },
      );
    }
    setOpen(false);
  };

  return (
    <div className="w-full space-y-1 sm:w-72">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Khoảng thời gian
      </p>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) syncDraft();
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            aria-label={`Lọc theo lịch: ${label}`}
            className="h-9 w-full justify-start gap-2 px-3 font-normal"
          >
            <CalendarDays className="size-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1 truncate text-left">{label}</span>
            {isFiltered && <span className="size-1.5 shrink-0 rounded-full bg-primary" />}
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="max-h-[80vh] w-[380px] max-w-[calc(100vw-1rem)] overflow-y-auto p-4"
        >
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold">Chọn kiểu lọc theo lịch</p>
              <div
                role="group"
                aria-label="Kiểu lọc lịch"
                className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1"
              >
                {MODES.map(([key, text]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={mode === key}
                    onClick={() => setMode(key)}
                    className={cn(
                      "rounded-md px-2 py-2 text-xs font-semibold transition-colors",
                      mode === key
                        ? "bg-card text-primary shadow-soft"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>

            {mode === "period" && (
              <FilterSelect
                label="Mốc thời gian"
                value={draftPeriod}
                onChange={setDraftPeriod}
                options={PERIOD_OPTIONS}
              />
            )}

            {mode === "month" && (
              <div className="grid grid-cols-2 gap-3">
                <FilterSelect
                  label="Năm"
                  value={draftYear}
                  onChange={setDraftYear}
                  options={yearOptions}
                />
                <FilterSelect
                  label="Tháng"
                  value={draftMonth}
                  onChange={setDraftMonth}
                  options={MONTH_OPTIONS}
                />
              </div>
            )}

            {mode === "range" && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Chọn ngày bắt đầu rồi ngày kết thúc; có thể mở ô tháng hoặc năm để chuyển nhanh.
                </p>
                <Calendar
                  mode="range"
                  selected={draftRange}
                  onSelect={setDraftRange}
                  defaultMonth={draftRange?.from ?? referenceDate}
                  numberOfMonths={1}
                  captionLayout="dropdown"
                  locale={vi}
                  startMonth={firstMonth}
                  endMonth={lastMonth}
                  formatters={{
                    formatMonthDropdown: (date) =>
                      date.toLocaleString("vi-VN", { month: "long" }),
                  }}
                  className="pointer-events-auto mx-auto p-0"
                />
                <p className="min-h-5 text-center text-xs font-medium text-primary" aria-live="polite">
                  {draftRange?.from
                    ? `${displayDay(dayKey(draftRange.from))} – ${displayDay(dayKey(draftRange.to ?? draftRange.from))}`
                    : "Chưa chọn ngày"}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!isFiltered}
                onClick={() => {
                  onChange({ mode: "period", period: "all" });
                  setOpen(false);
                }}
              >
                <RotateCcw /> Xoá lọc
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={apply}
                disabled={mode === "range" && !draftRange?.from}
              >
                Áp dụng
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
