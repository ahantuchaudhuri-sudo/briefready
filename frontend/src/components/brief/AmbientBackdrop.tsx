import { motion, useReducedMotion, useTransform, type MotionValue } from "motion/react";

/**
 * Fixed ambient canvas. Only these decorative layers move with scroll,
 * keeping all reading and editing surfaces stable.
 */
export default function AmbientBackdrop({ progress }: { progress: MotionValue<number> }) {
  const reduce = useReducedMotion();
  const emeraldY = useTransform(progress, [0, 1], [0, reduce ? 0 : -26]);
  const cobaltY = useTransform(progress, [0, 1], [0, reduce ? 0 : -42]);
  const gridY = useTransform(progress, [0, 1], [0, reduce ? 0 : -54]);
  const lagoonY = useTransform(progress, [0, 1], [0, reduce ? 0 : -72]);

  return (
    <div className="ambient-stage" aria-hidden="true">
      <motion.div style={{ y: emeraldY }} className="ambient-orb ambient-orb--emerald">
        <div className="ambient-drift" />
      </motion.div>
      <motion.div style={{ y: cobaltY }} className="ambient-orb ambient-orb--cobalt">
        <div className="ambient-drift" />
      </motion.div>
      <motion.div style={{ y: gridY }} className="ambient-grid" />
      <motion.div style={{ y: lagoonY }} className="ambient-orb ambient-orb--lagoon">
        <div className="ambient-drift" />
      </motion.div>
      <div className="ambient-noise" />
      <div className="ambient-vignette" />
    </div>
  );
}
