import { motion } from "framer-motion";
import type { ReactNode } from "react";

type EmptyStateProps = {
  title: string;
  message: string;
  action?: ReactNode;
  image?: string;
  showAnimation?: boolean;
};

export function EmptyState({ title, message, action, image, showAnimation = true }: EmptyStateProps) {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: "easeOut" }
    }
  };

  const imageVariants = {
    hidden: { opacity: 0, scale: 0.8 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: { duration: 0.6, ease: "easeOut" }
    }
  };

  const Wrapper = showAnimation ? motion.div : "div";
  const variants = showAnimation ? containerVariants : {};
  const initial = showAnimation ? "hidden" : {};
  const animate = showAnimation ? "visible" : {};

  return (
    <Wrapper
      className="rounded-2xl bg-gradient-to-b from-white to-cream-2 p-8 text-center shadow-lg"
      variants={variants}
      initial={initial}
      animate={animate}
    >
      {image ? (
        <motion.div
          className="mx-auto mb-6 flex justify-center"
          variants={imageVariants}
        >
          <img
            src={image}
            alt="Empty state"
            className="h-48 w-48 object-contain drop-shadow-sm"
          />
        </motion.div>
      ) : (
        <motion.div
          className="mx-auto mb-6 grid h-20 w-20 place-items-center rounded-2xl bg-gradient-to-br from-orange-100 to-orange-50"
          variants={itemVariants}
        >
          <motion.span
            className="h-10 w-10 rounded-full border-4 border-coffee/20 border-t-coffee"
            animate={{ rotate: 360 }}
            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
            aria-hidden="true"
          />
        </motion.div>
      )}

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
    </Wrapper>
  );
}
