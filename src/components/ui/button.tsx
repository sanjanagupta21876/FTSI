import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Touch targets are at least 44px on mobile (Blueprint Section 11.2).
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover shadow-xs",
        /* The main call to action on a dark or coloured ground. */
        accent: "bg-accent text-night font-semibold hover:bg-accent-hover shadow-xs",
        secondary:
          "bg-surface text-ink border border-border hover:bg-surface-subtle hover:border-border-strong",
        ghost: "text-ink-muted hover:text-ink hover:bg-surface-muted",
        destructive:
          "bg-danger text-white hover:bg-[#931d14] shadow-xs",
        outline:
          "border border-primary/30 bg-primary-soft text-primary hover:bg-primary-soft/70",
        link: "text-primary underline-offset-4 hover:underline p-0 h-auto",
      },
      size: {
        default: "min-h-11 sm:min-h-9 px-4 py-2",
        sm: "min-h-11 sm:min-h-9 px-3.5",
        lg: "min-h-11 px-5 text-base",
        icon: "min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
