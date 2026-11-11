import { useState } from "react";
import { CalendarClock, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatDate, formatPoints } from "@/lib/format";
import { useLoyalty } from "@/lib/loyalty/store";

export function ExpiryPanel() {
  const { state } = useLoyalty();
  const [query, setQuery] = useState("");
  const rows = state.transactions.filter(t => t.type === "earn").map(tx => {
    const date = new Date(tx.createdAt);
    const year = date.getUTCFullYear() + 1;
    const month = date.getUTCMonth();
    const day = Math.min(date.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
    date.setUTCDate(1);
    date.setUTCFullYear(year, month, day);
    return { tx, expiresAt: date.toISOString(), customer: state.customers.find(c => c.id === tx.customerId) };
  }).filter(({ customer }) => `${customer?.name ?? ""} ${customer?.phone ?? ""}`.toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi")))
    .sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt));
  return <section className="space-y-4">
    <div className="border-l-2 border-warning bg-warning/10 px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-semibold"><CalendarClock className="size-4 shrink-0" />Lịch hết hạn dự kiến · 12 tháng từ ngày tích</p>
      <p className="mt-2 text-sm text-muted-foreground">Chưa có số điểm còn lại theo từng lần tích; chưa thực hiện quét, nhắc hạn hoặc trừ điểm tự động.</p>
    </div>
    <div className="relative max-w-lg"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Tìm lịch hết hạn" placeholder="Tìm theo tên hoặc SĐT…" value={query} onChange={e => setQuery(e.target.value)} className="pl-10" /></div>
    <div className="admin-table-wrap"><table className="admin-table min-w-[700px]"><thead><tr><th>Thành viên</th><th>Hoá đơn</th><th>Ngày tích</th><th>Ngày hết hạn dự kiến</th><th className="text-right">Điểm tích ban đầu</th></tr></thead><tbody>{rows.map(({ tx, expiresAt, customer }) => <tr key={tx.id}><td><p className="font-semibold">{customer?.name ?? "—"}</p><p className="mt-1 text-xs text-muted-foreground">{customer?.phone}</p></td><td>{tx.invoiceId ?? "—"}</td><td>{formatDate(tx.createdAt)}</td><td>{formatDate(expiresAt)}</td><td className="text-right font-semibold tabular">{formatPoints(tx.points)}</td></tr>)}</tbody></table>{rows.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Chưa có lần tích điểm phù hợp.</p>}</div>
  </section>;
}