"use client";

import { VoiceAgent } from "@/components/VoiceAgent";

export default function Home() {
  return (
    <main className="relative min-h-screen bg-gradient-to-br from-[#faede3] via-white to-[#f4f7fb] px-5 py-16 text-zinc-900 md:px-10 lg:px-16">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-0 h-64 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-200/60 via-transparent to-transparent blur-3xl" />
      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-12">
        <VoiceAgent />
        <footer className="text-center text-xs text-zinc-400">
          Crafted for Brewing Stories Coffee · Voice-first ordering experience
        </footer>
      </div>
    </main>
  );
}
