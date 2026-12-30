import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-lg border border-field-border bg-field-bg px-3 py-2 text-base text-ink shadow-[inset_0_1px_0_var(--field-inset)] transition-[background-color,border-color,box-shadow,color] duration-200 outline-none placeholder:text-ink-faint hover:border-field-border-hover hover:bg-field-bg-hover focus-visible:border-primary/55 focus-visible:bg-field-bg-focus focus-visible:ring-3 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
