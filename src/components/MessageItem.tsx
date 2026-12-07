"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  ChevronDown,
  Copy,
  FileText,
  RefreshCw,
  Square,
  Volume2,
  Sparkles,
} from "lucide-react";
import { Message } from "@/types/chat";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { GrokLogo } from "./GrokLogo";

interface MessageItemProps {
  message: Message;
  isLast: boolean;
  onRegenerate?: () => void;
  onSpeak?: (text: string, messageId: string) => void;
  speakingId?: string | null;
}

function splitThinkTags(raw: string): {
  reasoning: string;
  answer: string;
  isThinkingOpen: boolean;
} {
  const openIdx = raw.indexOf("<think>");
  if (openIdx === -1) {
    return { reasoning: "", answer: raw, isThinkingOpen: false };
  }
  const closeIdx = raw.indexOf("</think>");
  if (closeIdx === -1) {
    return {
      reasoning: raw.slice(openIdx + 7).trim(),
      answer: raw.slice(0, openIdx).trim(),
      isThinkingOpen: true,
    };
  }
  const reasoning = raw.slice(openIdx + 7, closeIdx).trim();
  const answer = (
    raw.slice(0, openIdx) + raw.slice(closeIdx + 8)
  ).trim();
  return { reasoning, answer, isThinkingOpen: false };
}

export function MessageItem({
  message,
  isLast,
  onRegenerate,
  onSpeak,
  speakingId,
}: MessageItemProps) {
  const [copied, setCopied] = useState(false);
  const [showThinking, setShowThinking] = useState(false);

  const isUser = message.role === "user";
  const parsed = splitThinkTags(message.content);
  const combinedReasoning = [message.reasoning, parsed.reasoning]
    .filter(Boolean)
    .join("\n\n");
  const displayAnswer = parsed.answer;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(displayAnswer || message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const isSpeaking = speakingId === message.id;

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="flex justify-end mb-6"
      >
        <div className="max-w-[82%] sm:max-w-[72%] space-y-2">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att) =>
                att.dataUrl && att.type.startsWith("image/") ? (
                  <div key={att.id} className="photo max-w-[200px]">
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      className="max-h-48 object-cover"
                    />
                  </div>
                ) : (
                  <div
                    key={att.id}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--text-secondary)]"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span className="truncate max-w-[180px]">{att.name}</span>
                  </div>
                )
              )}
            </div>
          )}
          <div className="px-4 py-3 rounded-sm bg-[#E8B4B8]/80 text-[#4E342E] border border-[#8B4513]/40 shadow-[0_3px_12px_rgba(78,52,46,0.12)] text-[15px] leading-relaxed whitespace-pre-wrap">
            {message.content}
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="group mb-6 p-4 rounded-sm film-card flex gap-3.5 items-start"
    >
      <div className="shrink-0 mt-0.5 w-8 h-8 rounded-sm border border-[var(--border-subtle)] bg-[#D4A574]/50 text-[#4E342E] flex items-center justify-center">
        <GrokLogo size={16} spinning={Boolean(message.isStreaming)} />
      </div>

      <div className="flex-1 min-w-0">
        {combinedReasoning && (
          <div className="mb-3">
            <button
              type="button"
              onClick={() => setShowThinking((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border border-[var(--border-subtle)] bg-[#D4A574]/35 text-[var(--text-primary)] text-xs hover:border-[var(--border-strong)] transition-colors duration-200 cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span className="uppercase tracking-wider text-[11px]">
                {parsed.isThinkingOpen && message.isStreaming
                  ? "Thinking..."
                  : "Thought process"}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  showThinking ? "rotate-180" : ""
                }`}
              />
            </button>
            <AnimatePresence>
              {showThinking && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="mt-2 p-3 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)] text-xs font-mono whitespace-pre-wrap leading-relaxed">
                    {combinedReasoning}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {message.error ? (
          <div className="p-3.5 rounded-sm border border-[#8B4513] bg-[#E8B4B8]/80 text-[#4E342E] text-sm">
            <span className="font-mono text-xs uppercase tracking-wider block mb-1">
              Request Error
            </span>
            {message.error}
          </div>
        ) : (
          <div className="relative">
            {displayAnswer ? (
              <MarkdownRenderer content={displayAnswer} />
            ) : message.isStreaming ? (
              <div className="flex items-center gap-2 py-1 text-sm text-[var(--text-secondary)]">
                <span className="inline-block w-2 h-2 rounded-none bg-[var(--text-primary)] animate-pulse" />
                <span className="font-mono text-xs">Generating...</span>
              </div>
            ) : null}

            {message.isStreaming && displayAnswer && (
              <span className="inline-block w-2 h-4 ml-1 align-middle bg-[var(--text-primary)] animate-pulse" />
            )}
          </div>
        )}

        {!message.isStreaming && (
          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity duration-200">
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy response"
                title="Copy response"
                className="p-1.5 rounded-none border border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-200 cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>

              {onSpeak && displayAnswer && (
                <button
                  type="button"
                  onClick={() => onSpeak(displayAnswer, message.id)}
                  aria-label={isSpeaking ? "Stop speaking" : "Read aloud"}
                  title={isSpeaking ? "Stop speaking" : "Read aloud"}
                  className={`p-1.5 rounded-none border transition-colors duration-200 cursor-pointer ${
                    isSpeaking
                      ? "border-[var(--border-strong)] text-[var(--text-primary)] bg-[var(--bg-hover)]"
                      : "border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {isSpeaking ? (
                    <Square className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              {isLast && onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  aria-label="Regenerate response"
                  title="Regenerate response"
                  className="p-1.5 rounded-none border border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-200 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {message.model && (
              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                {message.model}
                {message.tokenEstimate ? ` · ~${message.tokenEstimate} tok` : ""}
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
