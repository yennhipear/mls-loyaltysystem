import { useState } from "react";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";

import { EmptyRow, FilterSelect, SearchField, Toolbar } from "@/components/admin/AdminParts";
import { textMatch } from "@/lib/admin/views";
import { TierBadge } from "@/components/loyalty/TierBadge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatDateTime } from "@/lib/format";
import { tierLabel, type RiskAction } from "@/lib/loyalty/engine";
import { useLoyalty } from "@/lib/loyalty/store";
import type { RiskFlag } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const STATUS: Record<RiskFlag["status"], string> = { open: "Chờ xem xét", cleared: "Đã gỡ cờ", restricted: "Đang hạn chế" };
const ACTIONS: [RiskAction, string][] = [
  ["clear", "Gỡ cờ"],
  ["block_redeem", "Khoá đổi quà bằng điểm"],
  ["block_privileged", "Chặn ưu đãi đặc quyền kỳ kế tiếp"],
];

/** Accounts that used a higher-rank offer and then lost that rank through a return. Admin decides; nothing is automatic. */
export function RiskPanel() {
  const { state, actions } = useLoyalty();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | RiskFlag["status"]>("all");
  const count = (st: RiskFlag["status"]) => state.riskFlags.filter((f) => f.status === st).length;
  const options = [["all", `Tất cả (${state.riskFlags.length})`], ...(Object.entries(STATUS) as [RiskFlag["status"], string][]).map(([k, v]) => [k, `${v} (${count(k)})`] as const)] as const;
  const flags = state.riskFlags
    .filter((f) => {
      const c = state.customers.find((x) => x.id === f.customerId);
      return (status === "all" || f.status === status) && textMatch(`${c?.name ?? ""} ${c?.phone ?? ""} ${c?.memberCode ?? ""} ${f.invoiceId}`, query);
    })
    .sort((a, b) => Number(b.status === "open") - Number(a.status === "open") || Date.parse(b.at) - Date.parse(a.at));

  function resolve(flag: RiskFlag, action: RiskAction) {
    const res = actions.resolveRiskFlag({ flagId: flag.id, action, reason: reasons[flag.id] ?? "", actor: "admin.01" });
    if (!res.ok) return setErrors((e) => ({ ...e, [flag.id]: res.error }));
    setErrors((e) => ({ ...e, [flag.id]: "" }));
    setReasons((r) => ({ ...r, [flag.id]: "" }));
    toast.success("Đã ghi nhận quyết định và lưu vào nhật ký");
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <ShieldAlert className="size-5 text-primary" /> Rủi ro lạm dụng chính sách
        </h2>
        <p className="text-xs text-muted-foreground">
          Hệ thống gắn cờ khi khách đã dùng ưu đãi của hạng cao rồi trả hàng làm mất hạng đó. Tài khoản không bị khoá tự động và hoá đơn cũ không bị huỷ — Quản trị xem bằng chứng và quyết định.
        </p>
      </div>
      <Toolbar active={!!query || status !== "all"} onReset={() => { setQuery(""); setStatus("all"); }}>
        <SearchField label="Tìm tài khoản bị gắn cờ" placeholder="Tên, SĐT, mã thành viên hoặc số hoá đơn…" value={query} onChange={setQuery} />
        <FilterSelect label="Trạng thái xử lý" value={status} onChange={setStatus} options={options} />
      </Toolbar>
      {flags.length === 0 && <div className="rounded-xl border border-dashed border-border bg-card"><EmptyRow>{state.riskFlags.length === 0 ? "Chưa có tài khoản nào bị gắn cờ." : "Không có trường hợp phù hợp với bộ lọc."}</EmptyRow></div>}
      {flags.map((f) => {
        const c = state.customers.find((x) => x.id === f.customerId);
        return (
          <article key={f.id} className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-soft">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">{c?.name ?? "—"}</p>
                <p className="text-xs text-muted-foreground">
                  {c?.memberCode} · {c?.phone}
                </p>
              </div>
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", f.status === "open" ? "bg-warning/20 text-warning-foreground" : f.status === "restricted" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")}>
                {STATUS[f.status]}
              </span>
            </div>
            <dl className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
              <Item label="Hoá đơn trả hàng" value={`#${f.invoiceId}`} />
              <Item label="Thời điểm" value={formatDateTime(f.at)} />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Hạng bị thu hồi</dt>
                <dd className="flex items-center gap-1.5">
                  <TierBadge tier={f.lostTier} className="text-[9px]" /> → <TierBadge tier={f.newTier} className="text-[9px]" />
                </dd>
              </div>
              <Item label="Ưu đãi đã dùng" value={f.offers.map((o) => `${o.name} (${o.code}, cần ${tierLabel(o.requiredTier)}, dùng ${formatDate(o.usedAt)})`).join("; ")} />
            </dl>
            {c?.restrictions && (
              <p className="text-xs text-destructive">
                Hạn chế hiện tại: {[c.restrictions.blockRedeem ? "khoá đổi quà bằng điểm" : "", c.restrictions.blockPrivilegedCycleId ? `chặn ưu đãi đặc quyền kỳ ${c.restrictions.blockPrivilegedCycleId}` : ""].filter(Boolean).join(", ")}
              </p>
            )}
            {f.resolvedAt && (
              <p className="text-xs text-muted-foreground">
                {f.resolvedBy} xử lý {formatDateTime(f.resolvedAt)} — lý do: {f.reason}
              </p>
            )}
            <div className="space-y-2 border-t border-border pt-3">
              <label className="block text-xs font-medium" htmlFor={`reason-${f.id}`}>
                Lý do xử lý (bắt buộc)
              </label>
              <Textarea id={`reason-${f.id}`} rows={2} value={reasons[f.id] ?? ""} onChange={(e) => setReasons((r) => ({ ...r, [f.id]: e.target.value }))} placeholder="VD: Khách trả hàng do sản phẩm lỗi, không có dấu hiệu lạm dụng" />
              {errors[f.id] && (
                <p role="alert" className="text-xs text-destructive">
                  {errors[f.id]}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {ACTIONS.map(([a, label]) => (
                  <Button key={a} size="sm" variant={a === "clear" ? "outline" : "secondary"} onClick={() => resolve(f, a)}>
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right">{value}</dd>
    </div>
  );
}
