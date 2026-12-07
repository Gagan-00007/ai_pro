"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { useChatStore } from "@/store/chatStore";

export function ArtifactPreview() {
  const artifact = useChatStore((s) => s.artifactContent);
  const setArtifact = useChatStore((s) => s.setArtifactContent);

  return (
    <AnimatePresence>
      {artifact && (
        <motion.div
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: "44%", opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="hidden lg:flex flex-col h-full border-l border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)] overflow-hidden shrink-0"
        >
          <div className="h-16 flex items-center justify-between px-4 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
            <span className="text-xs font-mono uppercase tracking-wider">
              {artifact.title}
            </span>
            <button
              type="button"
              aria-label="Close preview"
              onClick={() => setArtifact(null)}
              className="p-1.5 rounded-sm border border-[var(--border-subtle)] bg-[#E8B4B8] text-[#4E342E] hover:border-[#8B4513] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 bg-white">
            <iframe
              title={artifact.title}
              sandbox="allow-scripts"
              srcDoc={
                artifact.language === "svg"
                  ? `<!DOCTYPE html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#0a0a0a;">${artifact.code}</body></html>`
                  : artifact.code
              }
              className="w-full h-full border-0"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
