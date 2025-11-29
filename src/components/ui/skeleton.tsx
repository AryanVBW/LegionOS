import * as React from "react"
import { cn } from "../../lib/utils"

export function Skeleton({
    className,
    ...props
}: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={cn(
                "animate-pulse rounded-md bg-surface-elevated",
                className
            )}
            {...props}
        />
    )
}

interface LoadingSpinnerProps {
    size?: "sm" | "default" | "lg"
    className?: string
}

export function LoadingSpinner({ size = "default", className }: LoadingSpinnerProps) {
    const sizeClasses = {
        sm: "w-4 h-4",
        default: "w-6 h-6",
        lg: "w-8 h-8",
    }

    return (
        <div className={cn("relative", sizeClasses[size], className)}>
            <div className="absolute inset-0 rounded-full border-2 border-border"></div>
            <div className="absolute inset-0 rounded-full border-2 border-primary border-t-transparent animate-spin"></div>
        </div>
    )
}
