"use client";

import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Check, Copy, Eye } from "lucide-react";
import { useChatStore } from "@/store/chatStore";

interface MarkdownRendererProps {
  content: string;
}

function extractText(node: React.ReactNode): string {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return "";
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const setArtifactContent = useChatStore((s) => s.setArtifactContent);

  return (
    <div className="prose-monochrome text-[15px] leading-relaxed break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          pre({ children }) {
            return <>{children}</>;
          },
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || "");
            const isBlock = Boolean(match) || String(children).includes("\n");
            const language = match?.[1] || "text";
            const rawCode = extractText(children).replace(/\n$/, "");

            if (!isBlock) {
              return (
                <code
                  className="px-1.5 py-0.5 mx-0.5 rounded-none font-mono text-[13px] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  {...props}
                >
                  {children}
                </code>
              );
            }

            const canPreview =
              language.toLowerCase() === "html" ||
              language.toLowerCase() === "svg";

            return (
              <CodeBlock
                language={language}
                rawCode={rawCode}
                canPreview={canPreview}
                onPreview={() =>
                  setArtifactContent({
                    title: `${language.toUpperCase()} Preview`,
                    language: language.toLowerCase(),
                    code: rawCode,
                  })
                }
                className={className}
              >
                {children}
              </CodeBlock>
            );
          },
          p({ children }) {
            return <p className="mb-3 last:mb-0">{children}</p>;
          },
          ul({ children }) {
            return (
              <ul className="list-disc pl-5 mb-3 space-y-1.5 marker:text-[var(--text-secondary)]">
                {children}
              </ul>
            );
          },
          ol({ children }) {
            return (
              <ol className="list-decimal pl-5 mb-3 space-y-1.5 marker:text-[var(--text-secondary)]">
                {children}
              </ol>
            );
          },
          h1({ children }) {
            return (
              <h1 className="text-xl font-semibold tracking-tight mt-5 mb-2.5 text-[var(--text-primary)]">
                {children}
              </h1>
            );
          },
          h2({ children }) {
            return (
              <h2 className="text-lg font-semibold tracking-tight mt-4 mb-2 text-[var(--text-primary)]">
                {children}
              </h2>
            );
          },
          h3({ children }) {
            return (
              <h3 className="text-base font-semibold mt-3.5 mb-1.5 text-[var(--text-primary)]">
                {children}
              </h3>
            );
          },
          blockquote({ children }) {
            return (
              <blockquote className="border-l-2 border-[var(--border-strong)] pl-4 my-3 text-[var(--text-secondary)] italic">
                {children}
              </blockquote>
            );
          },
          table({ children }) {
            return (
              <div className="my-3 overflow-x-auto rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                <table className="w-full text-left text-sm border-collapse">
                  {children}
                </table>
              </div>
            );
          },
          thead({ children }) {
            return (
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                {children}
              </thead>
            );
          },
          th({ children }) {
            return (
              <th className="px-3.5 py-2 font-medium text-[var(--text-primary)]">
                {children}
              </th>
            );
          },
          td({ children }) {
            return (
              <td className="px-3.5 py-2 border-t border-[var(--border-subtle)] text-[var(--text-secondary)]">
                {children}
              </td>
            );
          },
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 decoration-[var(--border-strong)] hover:decoration-[var(--text-primary)] transition-colors"
              >
                {children}
              </a>
            );
          },
          hr() {
            return <hr className="my-4 border-[var(--border-subtle)]" />;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

function CodeBlock({
  language,
  rawCode,
  canPreview,
  onPreview,
  className,
  children,
}: {
  language: string;
  rawCode: string;
  canPreview: boolean;
  onPreview: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(rawCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-3.5 rounded-sm overflow-hidden border border-[var(--border-subtle)] shadow-[0_2px_10px_rgba(78,52,46,0.08)] bg-[var(--code-bg)]">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--border-subtle)] bg-[#D4A574]/35 text-[var(--text-primary)] text-xs">
        <span className="font-mono uppercase tracking-wider text-[11px]">
          {language}
        </span>
        <div className="flex items-center gap-2">
          {canPreview && (
            <button
              type="button"
              onClick={onPreview}
              className="flex items-center gap-1 px-2 py-0.5 rounded-sm border border-[var(--border-subtle)] bg-[#4A7B7C] text-white hover:bg-[#8B4513] transition-colors duration-200 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 px-2 py-0.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors duration-200 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
      <div className="p-3.5 overflow-x-auto text-[13px] font-mono leading-relaxed">
        <code className={className}>{children}</code>
      </div>
    </div>
  );
}
