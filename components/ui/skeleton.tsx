import { cn } from "@/lib/utils"

/** Placeholder block with a soft shimmer (static when the user prefers reduced motion; see globals.css). */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn("skeleton rounded-md", className)}
      {...props}
    />
  )
}

export { Skeleton }
