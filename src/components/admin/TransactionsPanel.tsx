import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDateTime, formatPoints } from "@/lib/format";
import { useLoyalty } from "@/lib/loyalty/store";
import { cn } from "@/lib/utils";

const LABELS = { earn: "Tích điểm", redeem: "Đổi điểm", reversal: "Trả hàng", expire: "Hết hạn" };

export function TransactionsPanel() {
  const { state } = useLoyalty();
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const rows = [...state.transactions].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  // Reconstruct historical balances backwards from the current balance, including the seed opening balance.
  const balances = new Map(state.customers.map(c => [c.id, c.balance]));
  const history = rows.map(tx => {
    const balance = balances.get(tx.customerId);
    if (balance !== undefined) balances.set(tx.customerId, balance - tx.points);
    return { tx, balance, customer: state.customers.find(c => c.id === tx.customerId) };
  }).filter(({ tx, customer }) => (type === "all" || tx.type === type) &&
    `${customer?.name ?? ""} ${customer?.phone ?? ""} ${customer?.memberCode ?? ""} ${tx.title}`.toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi")));

  return <section className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
      <div className="relative min-w-0"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Tìm giao dịch điểm" placeholder="Tên, SĐT, mã thành viên hoặc hoá đơn…" value={query} onChange={e => setQuery(e.target.value)} className="pl-10" /></div>
      <Select value={type} onValueChange={setType}><SelectTrigger aria-label="Loại giao dịch"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Tất cả giao dịch</SelectItem>{Object.entries(LABELS).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select>
    </div>
    <div className="admin-table-wrap"><table className="admin-table min-w-[850px]">
      <thead><tr><th>Thời gian</th><th>Thành viên</th><th>Loại</th><th>Nội dung</th><th className="text-right">Điểm</th><th className="text-right">Số dư</th></tr></thead>
      <tbody>{history.map(({ tx, customer, balance }) => <tr key={tx.id}>
        <td className="whitespace-nowrap text-muted-foreground">{formatDateTime(tx.createdAt)}</td><td><p className="font-semibold">{customer?.name ?? "—"}</p><p className="mt-1 text-xs text-muted-foreground">{customer?.memberCode}</p></td><td className="whitespace-nowrap">{LABELS[tx.type]}</td><td className="text-muted-foreground">{tx.title}{tx.delayed && <span className="ml-2 text-xs text-warning-foreground">Đồng bộ bù</span>}</td>
        <td className={cn("text-right font-semibold tabular", tx.points > 0 ? "text-success" : "text-destructive")}>{tx.points > 0 ? "+" : ""}{formatPoints(tx.points)}</td><td className="text-right tabular">{balance === undefined ? "—" : formatPoints(balance)}</td>
      </tr>)}</tbody>
    </table>{history.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Không có giao dịch phù hợp.</p>}</div>
    <p className="text-xs text-muted-foreground">{history.length} giao dịch</p>
  </section>;
}