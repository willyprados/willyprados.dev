import Image from "next/image";
import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { GrClose } from "react-icons/gr";
import me from "@/assets/images/willy_1x1.webp";

const greeting = {
  role: "assistant",
  content: "¡Hola! Soy el clon de Willy. ¿Qué te gustaría saber sobre mí o mis proyectos?",
};

export default function Chat({ open, setOpen }) {
  const [messages, setMessages] = useState([greeting]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const chatRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();

    const handleKeyDown = event => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, setOpen]);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages, loading, error]);

  const handleSubmit = async event => {
    event.preventDefault();
    const content = text.trim();
    if (!content || loading) return;

    const nextMessages = [...messages, { role: "user", content }];
    setMessages(nextMessages);
    setText("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const responseText = await response.text();
      let data;

      try {
        data = JSON.parse(responseText);
      } catch {
        console.error("Chat API returned a non-JSON response", {
          status: response.status,
          body: responseText.slice(0, 300),
        });
        throw new Error(
          response.ok
            ? "El servidor devolvió una respuesta no válida. Inténtalo de nuevo."
            : `El servidor del chat respondió con un error (${response.status}). Inténtalo más tarde.`,
        );
      }

      if (!response.ok) {
        throw new Error(data.message || "No se pudo enviar el mensaje.");
      }

      setMessages(current => [...current, { role: "assistant", content: data.message }]);
    } catch (requestError) {
      setError(requestError.message || "No pude conectar con el chat. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  if (!open) return null;

  return (
    <>
      <motion.button
        type="button"
        aria-label="Cerrar chat"
        className="fixed inset-0 bg-[#00000085] z-20 cursor-default backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setOpen(false)}
      />
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-title"
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 40 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="bg-[#f8efff] dark:bg-[#09030e] w-[calc(100%-1rem)] md:w-5/6 lg:w-2/6 h-[min(90dvh,48rem)] fixed p-4 rounded-xl shadow-xl z-30 inset-0 m-auto flex flex-col"
      >
        <header className="flex gap-3 items-center pr-10">
          <div className="rounded-full bg-purple-400 w-14 h-14 relative shrink-0">
            <Image
              className="rounded-full"
              src={me}
              width={512}
              height={512}
              alt=""
              draggable="false"
            />
          </div>
          <div>
            <h2 id="chat-title" className="font-bold text-lg">Willy Prado Clon</h2>
            <p className="text-sm flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${error ? "bg-red-500" : "bg-green-500"}`} />
              {error ? "No se pudo conectar" : loading ? "Escribiendo…" : "Listo para conversar"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar chat"
            className="absolute top-3 right-3 p-2 rounded-full hover:bg-purple-200 dark:hover:bg-white/10"
          >
            <GrClose aria-hidden="true" className="dark:text-white text-black" />
          </button>
        </header>

        <div className="w-full bg-purple-500 h-0.5 mt-4" />
        <div
          ref={chatRef}
          aria-live="polite"
          className="flex-1 min-h-0 flex flex-col pb-2 w-full overflow-y-auto"
        >
          {messages.map((message, index) => (
            <div
              key={`${index}-${message.role}`}
              className={`flex w-full mt-4 ${message.role === "user" ? "justify-end pl-12" : "justify-start pr-12"}`}
            >
              <p
                className={`max-w-full p-3 rounded-2xl font-medium whitespace-pre-wrap break-words text-[#17121b] ${message.role === "user" ? "bg-purple-300" : "bg-purple-200 dark:bg-purple-800 dark:text-white"}`}
              >
                {message.content}
              </p>
            </div>
          ))}
          {loading && (
            <p className="mt-3 px-2 text-sm text-gray-500" role="status">Willy está escribiendo…</p>
          )}
          {error && (
            <div className="mt-3 p-3 rounded-lg bg-red-100 text-red-800" role="alert">
              <p>{error}</p>
              <p className="text-sm mt-1">Puedes volver a enviar tu mensaje.</p>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="min-h-12 flex border-t-2 border-purple-500 dark:bg-[#ffffff36] bg-[#00000015] rounded-b-xl w-full items-stretch overflow-hidden"
        >
          <label className="sr-only" htmlFor="chat-message">Escribe tu mensaje</label>
          <textarea
            id="chat-message"
            ref={inputRef}
            className="p-3 flex-1 min-w-0 min-h-12 max-h-32 border-none resize-y outline-none bg-transparent"
            placeholder="Escribe un mensaje…"
            value={text}
            onChange={event => setText(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            disabled={loading}
            maxLength={2000}
            rows={1}
          />
          <button
            type="submit"
            aria-label="Enviar mensaje"
            disabled={loading || !text.trim()}
            className="w-14 shrink-0 hover:bg-[#da20ff1f] disabled:text-gray-500"
          >
            📤
          </button>
        </form>
        <p className="mt-1 text-xs text-gray-500">Enter para enviar · Shift+Enter para nueva línea</p>
      </motion.section>
    </>
  );
}
