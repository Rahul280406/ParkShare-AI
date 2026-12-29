import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/format";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] font-medium whitespace-nowrap transition-colors disabled:opacity-55 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-forest text-white hover:bg-forest-dark",
        accent: "bg-lime text-forest-dark hover:bg-[#a9da67]",
        outline: "border border-line bg-surface text-ink hover:border-[#c6d1c9] hover:bg-mint",
        ghost: "text-ink hover:bg-mint",
        danger: "bg-danger text-white hover:bg-[#962c22]",
        dangerOutline: "border border-[#ecd0cc] bg-surface text-danger hover:bg-[#fbf1ef]",
      },
      size: { sm: "h-9 px-3 text-sm", md: "h-11 px-4.5 text-[15px]", lg: "h-13 px-6 text-base", icon: "size-10" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type Props = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

export function Button({ className, variant, size, asChild, loading, disabled, children, ...props }: Props) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp className={cn(buttonVariants({ variant, size }), className)} disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined} {...(!asChild && !props.type ? { type: "button" as const } : {})} {...props}>
      {asChild ? children : <>{loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}{children}</>}
    </Comp>
  );
}
