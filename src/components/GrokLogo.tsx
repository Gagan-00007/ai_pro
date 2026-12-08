"use client";

import { motion } from "framer-motion";

interface GrokLogoProps {
  size?: number;
  spinning?: boolean;
  className?: string;
}

export function GrokLogo({
  size = 28,
  spinning = false,
  className = "",
}: GrokLogoProps) {
  return (
    <motion.img
      src="/nexa-logo.png"
      alt="Nexa logo"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`object-contain select-none ${className}`}
      animate={spinning ? { rotate: 360 } : { rotate: 0 }}
      transition={
        spinning
          ? { repeat: Infinity, duration: 3, ease: "linear" }
          : { duration: 0.3 }
      }
    />
  );
}
