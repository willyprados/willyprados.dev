import { chatKnowledge } from "@/data/chatKnowledge";

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 2000;

function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...headers,
    },
  });
}

export default async function handler(request) {
  let stage = "request";
  try {
    if (request.method !== "POST") {
      return jsonResponse(
        { message: "Método no permitido." },
        405,
        { Allow: "POST" },
      );
    }

    stage = "parse_request";
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ message: "El cuerpo de la petición no es JSON válido." }, 400);
    }

    const incomingMessages = body?.messages;
    if (!Array.isArray(incomingMessages) || incomingMessages.length === 0) {
      return jsonResponse({ message: "Envía al menos un mensaje." }, 400);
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
      return jsonResponse({ message: "El último mensaje debe ser del usuario." }, 400);
    }

    stage = "read_environment";
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return jsonResponse(
        { message: "El chat no está configurado. Añade OPENAI_API_KEY al entorno del servidor." },
        503,
      );
    }

    const model = process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini";
    const personality = process.env.PERSONALITY ||
      "Eres el clon conversacional de Willy Prado, desarrollador UX Engineer. Habla en primera persona, con cercanía y naturalidad. Responde en el idioma del usuario.";
    const systemPrompt = [
      personality,
      "Responde preguntas sobre Willy y sus proyectos usando únicamente la información de referencia incluida abajo. Si no hay datos suficientes, dilo con claridad y sugiere cómo contactar con Willy. Puedes mantener una conversación cordial sobre otros temas, pero no inventes datos personales ni profesionales.",
      `Información de referencia:\n${chatKnowledge}`,
    ].join("\n\n");

    stage = "openai_request";
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(25_000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        max_tokens: 400,
        messages: [{ role: "system", content: systemPrompt }, ...messages],
      }),
    });

    stage = "openai_response";
    const responseText = await response.text();
    let data;
    try {
      data = JSON.parse(responseText);
    } catch {
      console.error("OpenAI returned a non-JSON response", {
        status: response.status,
      });
      return jsonResponse(
        { message: "El servicio de IA devolvió una respuesta no válida.", code: "OPENAI_INVALID_RESPONSE" },
        502,
      );
    }

    if (!response.ok) {
      console.error("OpenAI chat error", {
        status: response.status,
        code: data?.error?.code,
        message: data?.error?.message,
      });
      return jsonResponse(
        {
          message: "No pude generar una respuesta ahora. Revisa la clave, el modelo y la facturación de OpenAI.",
          code: "OPENAI_UPSTREAM_ERROR",
        },
        502,
      );
    }

    const message = data.choices?.[0]?.message?.content?.trim();
    if (!message) {
      return jsonResponse({ message: "El chat devolvió una respuesta vacía." }, 502);
    }

    return jsonResponse({ message });
  } catch (error) {
    console.error("Chat handler failed", {
      stage,
      name: error?.name,
      message: error?.message,
    });
    return jsonResponse(
      { message: "La función del chat encontró un error.", code: "CHAT_HANDLER_ERROR" },
      500,
    );
  }
}

export const config = {
  runtime: "edge",
};
