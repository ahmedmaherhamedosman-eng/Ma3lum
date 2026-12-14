import { cn } from "@/lib/utils"

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-slate-300/80 ring-1 ring-inset ring-slate-400/30 dark:bg-slate-700 dark:ring-slate-600/50", className)}
      {...props}
    />
  )
}

export { Skeleton }
