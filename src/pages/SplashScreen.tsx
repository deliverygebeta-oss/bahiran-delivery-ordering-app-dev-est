import { useEffect, useState } from "react";
import { motion, type Variants } from "framer-motion";
import { getFeeConfig } from "../api/config";
import { useFeeStore } from "../stores/feeStore";

const containerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.15,
      delayChildren: 0.1,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
  },
};

const logoVariants: Variants = {
  hidden: { opacity: 0, scale: 0.6, rotate: -8 },
  visible: {
    opacity: 1,
    scale: 1,
    rotate: 0,
    transition: { type: "spring", stiffness: 200, damping: 16, mass: 0.8 },
  },
};

export function SplashScreen() {
  const setFeeConfig = useFeeStore((state) => state.setFeeConfig);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const response = await getFeeConfig();
        setFeeConfig(response.data);
      } catch {
        // Fee config failure should not block app startup.
      } finally {
        setIsReady(true);
      }
    })();
  }, [setFeeConfig]);

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-coffee px-8 text-center text-white">
      {/* Ambient background glow */}
      <motion.div
        className="pointer-events-none absolute h-72 w-72 rounded-full bg-[#ffca98]/20 blur-3xl"
        animate={{
          scale: [1, 1.15, 1],
          opacity: [0.4, 0.6, 0.4],
        }}
        transition={{
          duration: 4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      <motion.div
        className="relative"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div
          variants={logoVariants}
          className="mx-auto mb-6 grid h-3w-36 w-36 place-items-center rounded-[32px] text-coffee-dark shadow-ambient"
        >
          <img
            src="/images/notification_tab_icon.webp"
            alt="Bahiran Delivery"
            className="h-32 w-32 rounded-full"
          />
        </motion.div>

        <motion.h1 variants={itemVariants} className="font-display text-3xl font-bold">
          Bahiran Delivery
        </motion.h1>

        <motion.p variants={itemVariants} className="mt-3 font-body text-sm text-white/75">
          Preparing your culinary journey
        </motion.p>

        {/* Loading dots */}
        <motion.div variants={itemVariants} className="mt-6 flex justify-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-2 w-2 rounded-full bg-[#ffca98]"
              animate={
                isReady
                  ? { opacity: 1, scale: 1 }
                  : {
                      opacity: [0.3, 1, 0.3],
                      scale: [0.8, 1, 0.8],
                    }
              }
              transition={
                isReady
                  ? { duration: 0.2 }
                  : {
                      duration: 1.1,
                      repeat: Infinity,
                      delay: i * 0.15,
                      ease: "easeInOut",
                    }
              }
            />
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
}