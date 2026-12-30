import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type RevealTag = "div" | "section" | "figure" | "ol" | "li";

interface RevealProps {
  as?: RevealTag;
  children: ReactNode;
  className?: string;
  /** Stagger delay in ms, applied when the element enters the viewport. */
  delay?: number;
  id?: string;
  "data-testid"?: string;
  "aria-label"?: string;
}

/**
 * Scroll-driven reveal: content fades and rises into place as it enters the
 * viewport (IntersectionObserver). It degrades to always-visible when reduced
 * motion is requested or IO is unavailable, and only animates transform/opacity
 * so reading position never shifts.
 */
export default function Reveal({
  as: Tag = "div",
  children,
  className,
  delay = 0,
  ...rest
}: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.04 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const Component = Tag as ElementType;
  const style: CSSProperties = { transitionDelay: `${delay}ms` };

  return (
    <Component
      ref={ref}
      className={cn("reveal-on-scroll", className)}
      data-revealed={revealed}
      style={style}
      {...rest}
    >
      {children}
    </Component>
  );
}
