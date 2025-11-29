import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "../../lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97]",
  {
    variants: {
      variant: {
        default: "bg-blue-500 text-white shadow-sm hover:bg-blue-600 hover:shadow-md",
        secondary: "bg-white/10 text-white border border-white/20 hover:bg-white/20",
        outline: "border border-white/20 bg-transparent hover:bg-white/10 text-white",
        ghost: "hover:bg-white/10 text-white/70 hover:text-white",
        destructive: "bg-red-500 text-white shadow-sm hover:bg-red-600",
        success: "bg-green-500 text-white shadow-sm hover:bg-green-600",
        glass: "bg-black/40 backdrop-blur-md border border-white/10 text-white hover:bg-black/60",
        link: "text-blue-400 underline-offset-4 hover:underline hover:text-blue-300"
      },
      size: {
        default: "h-8 px-3 text-xs",
        sm: "h-6 px-2 text-[10px] rounded",
        lg: "h-9 px-4 text-sm",
        icon: "h-8 w-8",
        "icon-sm": "h-6 w-6"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
  VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
