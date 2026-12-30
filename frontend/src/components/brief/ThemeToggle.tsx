import { useEffect, useState, type MouseEvent } from "react";
import { useTheme } from "next-themes";
import { motion } from "motion/react";
import { Monitor, Moon, Sun } from "lucide-react";
import { SPRING } from "@/lib/motion";
import { applyTheme, THEME_CYCLE, type ThemeChoice } from "@/lib/theme";

const OPTIONS: { value: ThemeChoice; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light theme", Icon: Sun },
  { value: "dark", label: "Dark theme", Icon: Moon },
  { value: "system", label: "System theme", Icon: Monitor },
];

export default function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Keep native form controls (date pickers, scrollbars) and the browser chrome colour in sync.
  useEffect(() => {
    if (!resolvedTheme) return;
    const resolved = resolvedTheme === "dark" ? "dark" : "light";
    document.documentElement.style.colorScheme = resolved;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", resolved === "dark" ? "#060a0f" : "#f2f7f4");
  }, [resolvedTheme]);

  const current: ThemeChoice =
    mounted && (theme === "light" || theme === "dark" || theme === "system") ? theme : "dark";

  const pick = (next: ThemeChoice, event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    applyTheme(setTheme, next, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  };

  const cycle = (event: MouseEvent<HTMLButtonElement>) => {
    const next = THEME_CYCLE[(THEME_CYCLE.indexOf(current) + 1) % THEME_CYCLE.length];
    pick(next, event);
  };

  const CurrentIcon = OPTIONS.find((option) => option.value === current)?.Icon ?? Moon;

  return (
    <>
      <div className="theme-toggle hidden sm:inline-flex" role="group" aria-label="Colour theme" data-testid="theme-toggle">
        {OPTIONS.map(({ value, label, Icon }) => {
          const active = current === value;
          return (
            <button
              key={value}
              type="button"
              aria-label={label}
              aria-pressed={active}
              title={label}
              data-testid={`theme-option-${value}`}
              onClick={(event) => pick(value, event)}
              className="theme-toggle-btn"
            >
              {active && mounted && (
                <motion.span layoutId="theme-active-thumb" className="theme-toggle-thumb" transition={SPRING} />
              )}
              <Icon className="relative size-3.5" aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={cycle}
        className="theme-cycle-btn inline-flex sm:hidden"
        aria-label={`Theme: ${current}. Switch theme`}
        title={`Theme: ${current}`}
        data-testid="theme-cycle-button"
      >
        <CurrentIcon className="size-4" aria-hidden="true" />
      </button>
    </>
  );
}
