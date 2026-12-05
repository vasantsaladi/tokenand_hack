import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "rounded-sm bg-primary text-primary-foreground hover:bg-primary/85 shadow-[0_0_12px_rgba(0,224,255,0.25)]",
        destructive:
          "rounded-sm bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "rounded-sm border border-primary/40 bg-transparent text-primary hover:bg-primary/10",
        secondary:
          "rounded-sm border border-border bg-secondary text-secondary-foreground hover:border-primary/30 hover:bg-accent",
        ghost: "rounded-sm hover:bg-accent hover:text-accent-foreground",
        link: "rounded-sm text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 font-data text-[13px] tracking-wide",
        sm: "h-8 px-3 text-xs font-data",
        lg: "h-10 px-6 text-[14px] font-data",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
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
    return (
      <Comp
        className={cn(buttonVariants({ variant, size }), className)}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
