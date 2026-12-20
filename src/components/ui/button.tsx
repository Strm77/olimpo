import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        gold:
          "bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 bg-[length:200%_auto] text-[#1a0d2e] font-semibold shadow-[0_0_24px_-4px_rgba(233,196,90,0.55)] hover:bg-right hover:shadow-[0_0_32px_-2px_rgba(233,196,90,0.75)] duration-500",
        outline:
          "border border-primary/50 bg-primary/10 text-violet-100 shadow-sm hover:bg-primary/25 hover:border-primary",
        ghost: "hover:bg-secondary hover:text-secondary-foreground",
        link: "text-gold-300 underline-offset-4 hover:underline hover:text-gold-400",
        lime: "btn-lima rounded-full bg-acid font-medium text-ink hover:bg-acid-600 focus-visible:ring-ink/40",
        dark: "btn-escuro rounded-full bg-ink font-medium text-white hover:bg-ink-700 focus-visible:ring-acid",
        light: "btn-claro rounded-full border border-black/5 bg-white font-medium text-ink hover:bg-neutral-100 focus-visible:ring-ink/30",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-md px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
