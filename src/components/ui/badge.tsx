import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", {
  variants: {
    variant: {
      default: "border-primary/40 bg-primary/15 text-violet-200",
      gold: "border-gold-400/40 bg-gold-400/10 text-gold-300",
      success: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
      muted: "border-border bg-muted text-muted-foreground",
      lime: "border-transparent bg-acid text-ink",
      dark: "border-transparent bg-ink text-white",
      soft: "border-transparent bg-[#efefea] text-neutral-600",
    },
  },
  defaultVariants: { variant: "default" },
});

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
