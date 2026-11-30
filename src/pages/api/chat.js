import { chatKnowledge } from "@/data/chatKnowledge";

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 2000;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Método no permitido." });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      message: "El chat no está configurado. Añade OPENAI_API_KEY al entorno del servidor.",
    });
  }

  const incomingMessages = req.body?.messages;
  if (!Array.isArray(incomingMessages) || incomingMessages.length === 0) {
    return res.status(400).json({ message: "Envía al menos un mensaje." });
  }

  const messages = incomingMessages
    .filter(
      item =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.content === "string" &&
        item.content.trim().length > 0,
    )
    .slice(-MAX_MESSAGES)
    .map(item => ({
      role: item.role,
      content: item.content.trim().slice(0, MAX_MESSAGE_LENGTH),
    }));

  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return res.status(400).json({ message: "El último mensaje debe ser del usuario." });
  }

  const systemPrompt = [
    process.env.PERSONALITY ||
      "Eres el clon conversacional de Willy Prado, desarrollador UX Engineer. Habla en primera persona, con cercanía y naturalidad. Responde en el idioma del usuario.",
    "Responde preguntas sobre Willy y sus proyectos usando únicamente la información de referencia incluida abajo. Si no hay datos suficientes, dilo con claridad y sugiere cómo contactar con Willy. Puedes mantener una conversación cordial sobre otros temas, pero no inventes datos personales ni profesionales.",
    `Información de referencia:\n${chatKnowledge}`,
  ].join("\n\n");

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(25_000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini",
        temperature: 0.7,
        max_tokens: 400,
        messages: [{ role: "system", content: systemPrompt }, ...messages],
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      console.error("OpenAI chat error:", data?.error?.message || response.status);
      return res.status(502).json({
        message: "No pude generar una respuesta ahora. Inténtalo de nuevo en un momento.",
      });
    }

    const message = data.choices?.[0]?.message?.content?.trim();
    if (!message) {
      return res.status(502).json({ message: "El chat devolvió una respuesta vacía." });
    }

    return res.status(200).json({ message });
  } catch (error) {
    console.error("Chat request failed:", error);
    return res.status(502).json({
      message: "No pude conectar con el chat. Comprueba tu conexión e inténtalo de nuevo.",
    });
  }
}

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "64kb",
    },
  },
};
