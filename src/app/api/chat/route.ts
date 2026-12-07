import { NextRequest } from "next/server";
import { Attachment, ProviderId } from "@/types/chat";
import {
  deductUserTokens,
  getHostedConfig,
  getOrInitUserCredits,
  getUserFromAuthHeader,
} from "@/lib/supabaseAdmin";

interface IncomingMessage {
  role: "user" | "assistant" | "system";
  content: string;
  attachments?: Attachment[];
}

interface ChatRequestBody {
  provider: ProviderId;
  apiKey: string;
  baseUrl?: string;
  projectId?: string;
  model: string;
  messages: IncomingMessage[];
  systemPrompt?: string;
  test?: boolean;
  useHosted?: boolean;
}

function encodeSSE(payload: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(payload)}\n\n`);
}

function doneSSE(): Uint8Array {
  return new TextEncoder().encode("data: [DONE]\n\n");
}

function formatUpstreamError(label: string, status: number, rawText: string) {
  let msg = rawText;
  try {
    const parsed = JSON.parse(rawText);
    const extracted =
      parsed?.error?.message ||
      parsed?.errors?.[0]?.message ||
      parsed?.message;
    if (typeof extracted === "string" && extracted.trim()) {
      msg = extracted.split("\n")[0].trim();
    }
  } catch {
    // Keep rawText if not JSON
  }
  return Response.json(
    { error: `${label} error (${status}): ${msg}` },
    { status }
  );
}

function buildOpenAIMessages(
  messages: IncomingMessage[],
  systemPrompt?: string
) {
  const out: Array<{
    role: string;
    content: string | Array<Record<string, unknown>>;
  }> = [];

  if (systemPrompt) {
    out.push({ role: "system", content: systemPrompt });
  }

  for (const m of messages) {
    const textFiles = (m.attachments || [])
      .filter((a) => a.textContent)
      .map((a) => `\n\n[Attached file: ${a.name}]\n${a.textContent}`)
      .join("");
    const fullText = `${m.content}${textFiles}`;
    const images = (m.attachments || []).filter(
      (a) => a.dataUrl && a.type.startsWith("image/")
    );

    if (images.length > 0 && m.role === "user") {
      out.push({
        role: m.role,
        content: [
          { type: "text", text: fullText || "Analyze this image." },
          ...images.map((img) => ({
            type: "image_url",
            image_url: { url: img.dataUrl },
          })),
        ],
      });
    } else {
      out.push({ role: m.role, content: fullText });
    }
  }
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ChatRequestBody;
    let {
      provider,
      apiKey,
      baseUrl,
      projectId,
      model,
    } = body;
    provider = (provider || "").trim().toLowerCase() as ProviderId;
    const { messages, systemPrompt, test, useHosted } = body;

    let hostedUserId: string | null = null;
    if (useHosted && !test) {
      const user = await getUserFromAuthHeader(req.headers.get("authorization"));
      if (!user) {
        return Response.json(
          {
            error:
              "Please sign in to use free Granite tokens, or add your own API key in Settings.",
          },
          { status: 401 }
        );
      }
      const hosted = getHostedConfig();
      if (!hosted.available) {
        return Response.json(
          {
            error:
              "Hosted Granite API key is not configured on the server yet. Add HOSTED_API_KEY in .env.local or use your own API key in Settings.",
          },
          { status: 503 }
        );
      }
      const credits = await getOrInitUserCredits(user.id);
      if (credits.tokenBalance <= 0) {
        return Response.json(
          {
            error:
              "Your free token allowance is used up. Add your own API key in Settings to continue.",
          },
          { status: 402 }
        );
      }

      hostedUserId = user.id;
      provider = hosted.provider;
      apiKey = hosted.apiKey;
      baseUrl = hosted.baseUrl;
      projectId = hosted.projectId;
      model = hosted.model;
    }

    if (!model) {
      return Response.json({ error: "Model is required" }, { status: 400 });
    }
    if (!apiKey && provider !== "custom") {
      return Response.json(
        { error: "API key is required for this provider" },
        { status: 400 }
      );
    }

    const inputChars =
      (systemPrompt?.length || 0) +
      messages.reduce((sum, m) => sum + (m.content?.length || 0), 0);
    const inputTokenEst = Math.max(1, Math.ceil(inputChars / 4));

    const wrapHostedUsage = (sseStream: ReadableStream<Uint8Array>) => {
      if (!hostedUserId) return sseStream;
      const uid = hostedUserId;
      let outChars = 0;
      const decoder = new TextDecoder();
      const transform = new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
          outChars += decoder.decode(chunk, { stream: true }).length;
          controller.enqueue(chunk);
        },
        async flush() {
          const outTokens = Math.max(1, Math.ceil(outChars / 8));
          await deductUserTokens(uid, inputTokenEst + outTokens);
        },
      });
      return sseStream.pipeThrough(transform);
    };

    // 1. Anthropic Claude
    if (provider === "anthropic") {
      const url = `${(baseUrl || "https://api.anthropic.com/v1").replace(/\/$/, "")}/messages`;
      const sourceMessages: IncomingMessage[] = test
        ? [{ role: "user", content: "Reply with OK." }]
        : messages;
      const anthropicMessages = sourceMessages.map((m) => {
        const textFiles = (m.attachments || [])
          .filter((a) => a.textContent)
          .map((a) => `\n\n[Attached file: ${a.name}]\n${a.textContent}`)
          .join("");
        const images = (m.attachments || []).filter(
          (a) => a.dataUrl && a.type.startsWith("image/")
        );
        if (images.length > 0 && m.role === "user") {
          const blocks: Array<Record<string, unknown>> = images.map((img) => {
            const [meta, data] = (img.dataUrl || "").split(",");
            const mediaType =
              meta?.match(/data:(.*?);base64/)?.[1] || "image/png";
            return {
              type: "image",
              source: { type: "base64", media_type: mediaType, data },
            };
          });
          blocks.push({
            type: "text",
            text: `${m.content}${textFiles}` || "Analyze this image.",
          });
          return { role: m.role, content: blocks };
        }
        return { role: m.role, content: `${m.content}${textFiles}` };
      });

      const upstream = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: test ? 16 : 4096,
          system: systemPrompt || undefined,
          messages: anthropicMessages,
          stream: !test,
        }),
      });

      if (!upstream.ok) {
        return formatUpstreamError(
          "Anthropic",
          upstream.status,
          await upstream.text()
        );
      }

      if (test) {
        return Response.json({ ok: true });
      }

      const stream = new ReadableStream({
        async start(controller) {
          const reader = upstream.body?.getReader();
          if (!reader) {
            controller.close();
            return;
          }
          const decoder = new TextDecoder();
          let buffer = "";
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() || "";
              for (const line of lines) {
                if (!line.startsWith("data:")) continue;
                const dataStr = line.slice(5).trim();
                if (!dataStr || dataStr === "[DONE]") continue;
                try {
                  const evt = JSON.parse(dataStr);
                  if (evt.type === "content_block_delta") {
                    if (evt.delta?.type === "text_delta" && evt.delta.text) {
                      controller.enqueue(encodeSSE({ text: evt.delta.text }));
                    } else if (
                      evt.delta?.type === "thinking_delta" &&
                      evt.delta.thinking
                    ) {
                      controller.enqueue(
                        encodeSSE({ reasoning: evt.delta.thinking })
                      );
                    }
                  }
                } catch {
                  // Ignore partial JSON lines
                }
              }
            }
            controller.enqueue(doneSSE());
          } finally {
            controller.close();
          }
        },
      });

      return new Response(wrapHostedUsage(stream), {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    }

    // 2. Google Gemini
    if (provider === "gemini") {
      const root = (
        baseUrl || "https://generativelanguage.googleapis.com/v1beta"
      ).replace(/\/$/, "");
      const sourceMessages: IncomingMessage[] = test
        ? [{ role: "user", content: "Reply with OK." }]
        : messages;
      const contents = sourceMessages.map((m) => {
        const textFiles = (m.attachments || [])
          .filter((a) => a.textContent)
          .map((a) => `\n\n[Attached file: ${a.name}]\n${a.textContent}`)
          .join("");
        const parts: Array<Record<string, unknown>> = [
          { text: `${m.content}${textFiles}` || " " },
        ];
        const images = (m.attachments || []).filter(
          (a) => a.dataUrl && a.type.startsWith("image/")
        );
        for (const img of images) {
          const [meta, data] = (img.dataUrl || "").split(",");
          const mimeType =
            meta?.match(/data:(.*?);base64/)?.[1] || "image/png";
          parts.push({ inlineData: { mimeType, data } });
        }
        return {
          role: m.role === "assistant" ? "model" : "user",
          parts,
        };
      });

      const callGemini = (targetModel: string) => {
        const endpoint = test
          ? `${root}/models/${encodeURIComponent(targetModel)}:generateContent`
          : `${root}/models/${encodeURIComponent(targetModel)}:streamGenerateContent?alt=sse`;
        return fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            systemInstruction: systemPrompt
              ? { parts: [{ text: systemPrompt }] }
              : undefined,
            contents,
          }),
        });
      };

      let upstream = await callGemini(model);

      if (!upstream.ok) {
        const errText = await upstream.text();
        const isFreeTierZero =
          upstream.status === 429 &&
          (errText.includes("FreeTier") || errText.includes("limit: 0")) &&
          model !== "gemini-3.8-flash";

        if (isFreeTierZero) {
          upstream = await callGemini("gemini-3.8-flash");
          if (!upstream.ok) {
            return formatUpstreamError(
              "Gemini",
              upstream.status,
              await upstream.text()
            );
          }
        } else {
          return formatUpstreamError("Gemini", upstream.status, errText);
        }
      }

      if (test) {
        return Response.json({ ok: true });
      }

      const stream = new ReadableStream({
        async start(controller) {
          const reader = upstream.body?.getReader();
          if (!reader) {
            controller.close();
            return;
          }
          const decoder = new TextDecoder();
          let buffer = "";
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() || "";
              for (const line of lines) {
                if (!line.startsWith("data:")) continue;
                const dataStr = line.slice(5).trim();
                if (!dataStr || dataStr === "[DONE]") continue;
                try {
                  const evt = JSON.parse(dataStr);
                  const parts = evt.candidates?.[0]?.content?.parts || [];
                  for (const part of parts) {
                    if (part.thought && part.text) {
                      controller.enqueue(encodeSSE({ reasoning: part.text }));
                    } else if (part.text) {
                      controller.enqueue(encodeSSE({ text: part.text }));
                    }
                  }
                } catch {
                  // Ignore partial JSON
                }
              }
            }
            controller.enqueue(doneSSE());
          } finally {
            controller.close();
          }
        },
      });

      return new Response(wrapHostedUsage(stream), {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    }

    // 3. IBM Granite (watsonx.ai native API)
    const isLocalOrOpenAICompat =
      (baseUrl || "").includes("localhost") ||
      (baseUrl || "").includes("127.0.0.1") ||
      (baseUrl || "").includes("openrouter.ai");

    if (provider === "ibm" && !isLocalOrOpenAICompat) {
      if (!projectId) {
        return Response.json(
          {
            error: useHosted
              ? "HOSTED_PROJECT_ID is missing in your server/Vercel Environment Variables."
              : "watsonx.ai Project ID is required for IBM Cloud endpoints.",
          },
          { status: 400 }
        );
      }

      let bearerToken = apiKey;
      if (!apiKey.startsWith("eyJ")) {
        const iamRes = await fetch("https://iam.cloud.ibm.com/identity/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "urn:ibm:params:oauth:grant-type:apikey",
            apikey: apiKey,
          }),
        });
        if (!iamRes.ok) {
          return formatUpstreamError(
            "IBM IAM",
            iamRes.status,
            await iamRes.text()
          );
        }
        const iamData = (await iamRes.json()) as { access_token?: string };
        if (!iamData.access_token) {
          return Response.json(
            { error: "IBM IAM did not return an access_token" },
            { status: 401 }
          );
        }
        bearerToken = iamData.access_token;
      }

      const root = (
        baseUrl || "https://us-south.ml.cloud.ibm.com/ml/v1"
      ).replace(/\/$/, "");
      const endpoint = `${root}/text/chat${test ? "" : "_stream"}?version=2023-05-29`;

      const upstream = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${bearerToken}`,
        },
        body: JSON.stringify({
          model_id: model,
          project_id: projectId,
          messages: test
            ? [{ role: "user", content: "Reply with OK." }]
            : buildOpenAIMessages(messages, systemPrompt),
          max_tokens: test ? 16 : 2048,
        }),
      });

      if (!upstream.ok) {
        return formatUpstreamError(
          "IBM Granite",
          upstream.status,
          await upstream.text()
        );
      }

      if (test) {
        return Response.json({ ok: true });
      }

      const stream = new ReadableStream({
        async start(controller) {
          const reader = upstream.body?.getReader();
          if (!reader) {
            controller.close();
            return;
          }
          const decoder = new TextDecoder();
          let buffer = "";
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() || "";
              for (const line of lines) {
                if (!line.startsWith("data:")) continue;
                const dataStr = line.slice(5).trim();
                if (!dataStr || dataStr === "[DONE]") continue;
                try {
                  const evt = JSON.parse(dataStr);
                  const content = evt.choices?.[0]?.delta?.content;
                  if (content) {
                    controller.enqueue(encodeSSE({ text: content }));
                  }
                } catch {
                  // Ignore partial JSON
                }
              }
            }
            controller.enqueue(doneSSE());
          } finally {
            controller.close();
          }
        },
      });

      return new Response(wrapHostedUsage(stream), {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    }

    // 4. OpenAI-Compatible (xAI Grok, OpenAI, OpenRouter, Custom, or IBM OpenAI-compatible proxy)
    const defaultUrls: Record<string, string> = {
      xai: "https://api.x.ai/v1",
      openai: "https://api.openai.com/v1",
      openrouter: "https://openrouter.ai/api/v1",
      custom: "http://localhost:11434/v1",
    };
    const root = (baseUrl || defaultUrls[provider] || defaultUrls.openai).replace(
      /\/$/,
      ""
    );
    const url = `${root}/chat/completions`;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (apiKey) {
      headers["Authorization"] = `Bearer ${apiKey}`;
    }
    if (provider === "openrouter") {
      headers["HTTP-Referer"] = "http://localhost:3000";
      headers["X-Title"] = "Monochrome Grok Chat";
    }

    const upstream = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages: test
          ? [{ role: "user", content: "Reply with OK." }]
          : buildOpenAIMessages(messages, systemPrompt),
        stream: !test,
        max_tokens: test ? 16 : undefined,
      }),
    });

    if (!upstream.ok) {
      return formatUpstreamError(
        provider.toUpperCase(),
        upstream.status,
        await upstream.text()
      );
    }

    if (test) {
      return Response.json({ ok: true });
    }

    const stream = new ReadableStream({
      async start(controller) {
        const reader = upstream.body?.getReader();
        if (!reader) {
          controller.close();
          return;
        }
        const decoder = new TextDecoder();
        let buffer = "";
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            for (const line of lines) {
              if (!line.startsWith("data:")) continue;
              const dataStr = line.slice(5).trim();
              if (!dataStr) continue;
              if (dataStr === "[DONE]") {
                controller.enqueue(doneSSE());
                continue;
              }
              try {
                const evt = JSON.parse(dataStr);
                const delta = evt.choices?.[0]?.delta;
                if (delta?.reasoning_content) {
                  controller.enqueue(
                    encodeSSE({ reasoning: delta.reasoning_content })
                  );
                }
                if (delta?.content) {
                  controller.enqueue(encodeSSE({ text: delta.content }));
                }
              } catch {
                // Ignore partial JSON
              }
            }
          }
          controller.enqueue(doneSSE());
        } finally {
          controller.close();
        }
      },
    });

    return new Response(wrapHostedUsage(stream), {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown server error";
    return Response.json({ error: message }, { status: 500 });
  }
}
