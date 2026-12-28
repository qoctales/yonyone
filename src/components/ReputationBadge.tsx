import { Star, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface ReputationBadgeProps {
  score: number | null;
  totalRatings: number;
  className?: string;
  showText?: boolean;
}

export function ReputationBadge({ score, totalRatings, className, showText = true }: ReputationBadgeProps) {
  // Safe default
  const displayScore = score ?? 5.0;

  // Visual Trust Signals based on the new spec:
  // >= 4.5 -> Premium (gold / glow)
  // 3.5 - 4.5 -> Normal
  // < 3.5 -> Warning
  
  let variant = "normal";
  if (displayScore >= 4.5) variant = "premium";
  else if (displayScore < 3.5) variant = "warning";

  const getStyle = () => {
    switch (variant) {
      case "premium":
        return "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:border-amber-900 shadow-[0_0_10px_rgba(251,191,36,0.2)]";
      case "warning":
        return "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:border-orange-900";
      default:
        return "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800 dark:text-zinc-300";
    }
  };

  const IconComponent = variant === "warning" ? ShieldAlert : Star;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={cn("inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap cursor-default", getStyle(), className)}>
             <IconComponent className={cn("w-3.5 h-3.5", variant === "premium" ? "fill-amber-500 text-amber-500" : variant === "warning" ? "text-orange-500" : "fill-zinc-500 text-zinc-500")} />
             <span>{displayScore.toFixed(1)}</span>
             {showText && (
                <span className="font-normal opacity-80 pl-0.5">({totalRatings} review{totalRatings !== 1 ? 's' : ''})</span>
             )}
          </div>
        </TooltipTrigger>
        <TooltipContent side="top">
          <p className="text-xs">This score reflects past real-life experiences</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
