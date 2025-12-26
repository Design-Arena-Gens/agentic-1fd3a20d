"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { menuSections } from "@/data/menu";
import {
  AgentMemory,
  AgentOutcome,
  getAgentReply,
  initialMemory,
} from "@/lib/voiceAgent";
import { cn } from "@/lib/utils";

type ConversationTurn = {
  role: "assistant" | "user";
  text: string;
  id: string;
};

type SpeechRecognitionResult = {
  0: {
    transcript: string;
  };
  isFinal: boolean;
};

type SpeechRecognitionEventLike = {
  results: SpeechRecognitionResult[];
};

type SpeechRecognitionInstance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
    SpeechRecognition?: SpeechRecognitionConstructor;
  }
}

const initialAssistantMessage =
  "Namaste! Brewing Stories Coffee mein swagat hai. Bolkar ya type karke order dijiye, main turant madad karoonga.";

const formatTimestamp = () => new Date().getTime().toString();

const MICROPHONE_UNSUPPORTED_MESSAGE =
  "Is browser mein Speech Recognition enable nahi hai. Manual input ka istemaal karein.";

export function VoiceAgent() {
  const [conversation, setConversation] = useState<ConversationTurn[]>([
    { role: "assistant", text: initialAssistantMessage, id: formatTimestamp() },
  ]);
  const [, setMemory] = useState<AgentMemory>(initialMemory);
  const [suggestions, setSuggestions] = useState<string[]>([
    "Show me today's specials",
    "Recommend something cold",
    "What's the pickup time?",
  ]);
  const [draft, setDraft] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [autoVoice, setAutoVoice] = useState(true);
  const [recognitionError, setRecognitionError] = useState<string | undefined>(
    undefined,
  );

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const speechSynthesisSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;
  const recognitionSupported =
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition);

  const speak = useCallback(
    (text: string) => {
      if (!speechSynthesisSupported || !autoVoice) return;
      if (typeof window === "undefined") return;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-IN";
      utterance.rate = 1;
      utterance.pitch = 1;
      window.speechSynthesis.speak(utterance);
    },
    [autoVoice, speechSynthesisSupported],
  );

  const appendTurns = useCallback(
    (outcome: AgentOutcome, userMessage: string) => {
      const now = formatTimestamp();
      const agentNow = (parseInt(now, 10) + 1).toString();
      setConversation((prev) => [
        ...prev,
        { role: "user", text: userMessage, id: now },
        { role: "assistant", text: outcome.reply, id: agentNow },
      ]);
      setSuggestions(outcome.followUps);
      speak(outcome.reply);
    },
    [speak],
  );

  const processMessage = useCallback(
    (message: string) => {
      const trimmed = message.trim();
      if (!trimmed) return;
      setMemory((prevMemory) => {
        const outcome = getAgentReply(trimmed, prevMemory);
        appendTurns(outcome, trimmed);
        return outcome.memory;
      });
      setTranscript("");
    },
    [appendTurns],
  );

  useEffect(() => {
    if (!recognitionSupported) return;
    if (typeof window === "undefined") return;

    const SpeechRecognitionCtor =
      (window.SpeechRecognition ?? window.webkitSpeechRecognition)!;
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onstart = () => {
      setIsListening(true);
      setTranscript("");
      setRecognitionError(undefined);
    };
    recognition.onend = () => {
      setIsListening(false);
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      setRecognitionError(
        event.error === "not-allowed"
          ? "Microphone permission deny ho gaya. Browser settings check karein."
          : "Voice capture mein dikkat aayi. Phir se try karein ya type karein.",
      );
    };
    recognition.onresult = (event) => {
      const text = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ");
      setTranscript(text);

      const isFinal = event.results[event.results.length - 1]?.isFinal;
      if (isFinal) {
        processMessage(text);
      }
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.stop();
    };
  }, [processMessage, recognitionSupported]);

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [conversation]);

  useEffect(() => {
    if (!autoVoice && typeof window !== "undefined") {
      window.speechSynthesis.cancel();
    }
  }, [autoVoice]);

  const handleManualSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const text = draft.trim();
      if (!text) return;
      processMessage(text);
      setDraft("");
    },
    [draft, processMessage],
  );

  const toggleListening = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition || !recognitionSupported) {
      setRecognitionError(MICROPHONE_UNSUPPORTED_MESSAGE);
      return;
    }
    if (isListening) {
      recognition.stop();
      return;
    }
    try {
      recognition.start();
    } catch {
      setRecognitionError(
        "Microphone already in-use lag raha hai. Thodi der baad try karein.",
      );
    }
  }, [isListening, recognitionSupported]);

  const quickActions = useMemo(() => suggestions.slice(0, 4), [suggestions]);

  const listeningIndicator = isListening ? "Listening…" : "Tap to speak";
  const recognitionMessage = !recognitionSupported
    ? MICROPHONE_UNSUPPORTED_MESSAGE
    : recognitionError;

  return (
    <div className="relative flex flex-col gap-10 rounded-3xl border border-white/40 bg-white/70 p-8 shadow-2xl backdrop-blur md:p-10">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.35em] text-amber-600">
            Brewing Stories Coffee
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-zinc-900 md:text-4xl">
            Voice-first Barista, powered by you
          </h1>
          <p className="mt-2 max-w-xl text-sm text-zinc-600 md:text-base">
            Discuss cravings, tweak recipes, and place your order in Hinglish.
            The agent remembers your choices, schedules pickup, and keeps things
            personal.
          </p>
        </div>

        <div className="flex flex-col items-start gap-3 md:items-end">
          <button
            onClick={toggleListening}
            className={cn(
              "group flex items-center gap-3 rounded-full border px-5 py-3 text-sm font-medium shadow-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
              isListening
                ? "border-emerald-500/30 bg-emerald-500 text-white focus-visible:outline-emerald-500"
                : "border-zinc-200 bg-white text-zinc-800 hover:border-amber-400 hover:text-amber-700 focus-visible:outline-amber-500",
            )}
          >
            <span
              className={cn(
                "inline-flex h-2.5 w-2.5 rounded-full",
                isListening ? "bg-white" : "bg-emerald-500/80 group-hover:bg-amber-500",
              )}
            />
            {listeningIndicator}
          </button>

          <label className="flex items-center gap-2 text-xs text-zinc-500">
            <input
              type="checkbox"
              checked={autoVoice}
              onChange={() => setAutoVoice((prev) => !prev)}
              className="h-4 w-4 rounded border-zinc-300 text-amber-600 focus:ring-amber-500"
            />
            Auto speak replies
          </label>
        </div>
      </div>

      {recognitionMessage && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
          {recognitionMessage}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-6 rounded-2xl border border-white/40 bg-white/80 p-6 shadow-lg backdrop-blur">
          <header className="flex flex-col gap-4 border-b border-zinc-100 pb-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900">
                Conversation
              </h2>
              <p className="text-sm text-zinc-500">
                Agent remembers your last intent, name, and pickup preferences.
              </p>
            </div>
            {transcript && (
              <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                {transcript}
              </span>
            )}
          </header>

          <div
            ref={scrollRef}
            className="flex max-h-[420px] flex-col gap-4 overflow-y-auto pr-2"
          >
            {conversation.map((turn) => (
              <div
                key={turn.id}
                className={cn(
                  "flex w-full items-start gap-3",
                  turn.role === "user" ? "flex-row-reverse text-right" : "flex-row",
                )}
              >
                <div
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold uppercase",
                    turn.role === "user"
                      ? "bg-amber-100 text-amber-700"
                      : "bg-zinc-900 text-zinc-50",
                  )}
                >
                  {turn.role === "user" ? "You" : "AI"}
                </div>
                <p
                  className={cn(
                    "max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm",
                    turn.role === "user"
                      ? "bg-amber-100 text-amber-900"
                      : "bg-white text-zinc-700",
                  )}
                >
                  {turn.text}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {quickActions.map((item) => (
                <button
                  key={item}
                  onClick={() => processMessage(item)}
                  className="rounded-full border border-amber-100 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-700 transition hover:border-amber-300 hover:bg-amber-100"
                >
                  {item}
                </button>
              ))}
            </div>

            <form
              onSubmit={handleManualSubmit}
              className="flex flex-col gap-2 rounded-2xl border border-zinc-100 bg-white px-4 py-3 shadow-sm md:flex-row md:items-center"
            >
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Prefer typing? Describe your drink or ask a question…"
                rows={2}
                className="w-full resize-none border-none bg-transparent text-sm text-zinc-700 outline-none placeholder:text-zinc-400"
              />
              <button
                type="submit"
                className="shrink-0 rounded-full bg-amber-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-amber-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
              >
                Send
              </button>
            </form>
          </div>
        </section>

        <aside className="flex flex-col gap-6 rounded-2xl border border-white/40 bg-white/80 p-6 shadow-lg backdrop-blur">
          <div>
            <h3 className="text-lg font-semibold text-zinc-900">Today&apos;s bar</h3>
            <p className="mt-1 text-sm text-zinc-500">
              Seasonal beans, handcrafted syrups, and pastries baked 6am daily.
            </p>
          </div>

          <div className="flex flex-col gap-4">
            {menuSections.map((section) => (
              <div
                key={section.title}
                className="rounded-2xl border border-zinc-100 bg-white/90 p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold uppercase tracking-wide text-amber-700">
                      {section.title}
                    </h4>
                    {section.highlight && (
                      <p className="mt-1 text-xs text-zinc-500">
                        {section.highlight}
                      </p>
                    )}
                  </div>
                </div>

                <ul className="mt-3 flex flex-col gap-3">
                  {section.items.slice(0, 3).map((item) => (
                    <li key={item.name} className="flex flex-col gap-1">
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="text-sm font-medium text-zinc-800">
                          {item.name}
                        </span>
                        <span className="text-xs font-semibold text-emerald-600">
                          ₹{item.price.toFixed(2)}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500">{item.description}</p>
                      {item.tags && (
                        <div className="mt-1 flex flex-wrap gap-2">
                          {item.tags.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-600"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-5 text-sm text-emerald-800">
            Voice agent tip: Try saying{" "}
            <span className="font-semibold">
              “Add two Velvet Lattes and set pickup in 15 minutes.”
            </span>
            {" "}It will remember every detail automatically.
          </div>
        </aside>
      </div>
    </div>
  );
}
