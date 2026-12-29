type OllamaMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

const OLLAMA_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen2.5:3b";

export async function generateAIResponse(
  messages: OllamaMessage[]
): Promise<string> {
  let response: Response;

  try {
    response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages,
        stream: false
      }),
      signal: AbortSignal.timeout(120000)
    });
  } catch {
    throw new Error(
      "Cannot connect to Ollama. Please make sure Ollama is running."
    );
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Ollama error (${response.status}): ${errorText}`);
  }

  const data = await response.json() as {
    message?: { content?: string };
  };

  const reply = data.message?.content?.trim();

  if (!reply) {
    throw new Error("Ollama returned an empty response.");
  }

  return reply;
}
