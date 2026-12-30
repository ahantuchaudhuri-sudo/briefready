import { motion, type MotionValue } from "motion/react";
import { SECTION_IDS, SECTION_LABELS, type SectionId } from "@/lib/brief/sections";

interface Props {
  activeSection: SectionId;
  /** Smoothed 0→1 scroll progress through the brief pane. */
  progress: MotionValue<number>;
  onJump: (id: SectionId) => void;
}

/** Vertical scroll-progress rail for the brief pane (desktop). */
export default function ProgressRail({ activeSection, progress, onJump }: Props) {
  const activeIndex = SECTION_IDS.indexOf(activeSection);

  return (
    <nav aria-label="Brief progress" className="brief-rail" data-testid="brief-progress-rail">
      <div className="brief-rail-track">
        <motion.span aria-hidden="true" className="brief-rail-fill" style={{ scaleY: progress }} />
        {SECTION_IDS.map((id, index) => {
          const active = id === activeSection;
          const state = active ? "is-active" : index < activeIndex ? "is-passed" : "";
          return (
            <button
              key={id}
              type="button"
              onClick={() => onJump(id)}
              aria-label={`Jump to ${SECTION_LABELS[id]}`}
              aria-current={active ? "location" : undefined}
              data-testid={`rail-${id}`}
              className={`brief-rail-dot ${state}`}
            >
              <span className="brief-rail-dot-core" />
              <span className="brief-rail-tip" aria-hidden="true">
                {SECTION_LABELS[id]}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
