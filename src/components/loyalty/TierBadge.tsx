import { Crown } from "lucide-react";

import { tierName } from "@/lib/loyalty/engine";
import type { TierId } from "@/lib/loyalty/types";
import { cn } from "@/lib/utils";

const styles: Record<TierId, string> = {
  member: "bg-tier-member text-tier-member-foreground",
  silver: "bg-tier-silver text-tier-silver-foreground",
  gold: "bg-tier-gold text-tier-gold-foreground",
  vip: "bg-tier-vip text-tier-vip-foreground",
};

export function TierBadge({ tier, className }: { tier: TierId; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider",
        styles[tier],
        className,
      )}
    >
      {tier === "vip" && <Crown className="size-3" />}
      Hạng {tierName(tier)}
    </span>
  );
}

export const tierCardClass: Record<TierId, string> = {
  member: "card-member",
  silver: "card-silver",
  gold: "card-gold",
  vip: "card-vip",
};
