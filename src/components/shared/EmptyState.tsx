import { motion } from "framer-motion";
import type { ReactNode } from "react";
import type { Variants } from "framer-motion";

type EmptyStateProps = {
  title: string;
  message: string;
  action?: ReactNode;
  image?: string;
  showAnimation?: boolean;
};

export function EmptyState({
  title,
  message,
  action,
  image = "/bahiran_kid.webp",
  showAnimation = true,
}: EmptyStateProps) {
  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.1,
      },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: "easeOut" },
    },
  };

  const imageVariants: Variants = {
    hidden: { opacity: 0, scale: 0.8 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: { duration: 0.6, ease: "easeOut" },
    },
  };

  return (
    <motion.div
      className="rounded-2xl bg-gradient-to-b from-white to-cream-2 p-8 text-center shadow-lg"
      variants={showAnimation ? containerVariants : undefined}
      initial={showAnimation ? "hidden" : false}
      animate={showAnimation ? "visible" : undefined}
    >
      <motion.div className="mx-auto mb-0 flex justify-center" variants={imageVariants}>
        <img
          src={image}
          alt="Empty state"
          className="h-60 w-64 object-contain drop-shadow-sm"
        />
      </motion.div>

      <motion.h3
        className="font-display text-2xl font-bold text-coffee-dark"
        variants={itemVariants}
      >
        {title}
      </motion.h3>

      <motion.p
        className="mt-3 font-body text-sm leading-6 text-muted"
        variants={itemVariants}
      >
        {message}
      </motion.p>

      {action ? (
        <motion.div className="mt-6" variants={itemVariants}>
          {action}
        </motion.div>
      ) : null}
    </motion.div>
  );
}
