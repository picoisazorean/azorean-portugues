"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";

type Category = "all" | "vocab" | "grammar" | "slang" | "song";
type CardStatus = "new" | "review" | "known";

interface VocabCard {
  id: string;
  word: string;
  meaning: string;
  category: string;
  example: string | null;
  source_song: string | null;
  date_learned: string | null;
  status: CardStatus;
  state_id: string | null;
}

export default function Home() {
  const [cards, setCards] = useState<VocabCard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [filter, setFilter] = useState<Category>("all");
  const [loading, setLoading] = useState(true);

  const fetchCards = useCallback(async () => {
    const { data, error } = await supabase
      .from("portuguese_vocab")
      .select(`
        id, word, meaning, category, example, source_song, date_learned,
        portuguese_card_state (id, status)
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching cards:", error);
      setLoading(false);
      return;
    }

    const mapped: VocabCard[] = (data || []).map((row: Record<string, unknown>) => {
      const stateArr = row.portuguese_card_state as { id: string; status: string }[] | null;
      const state = Array.isArray(stateArr) ? stateArr[0] : null;
      return {
        id: row.id as string,
        word: row.word as string,
        meaning: row.meaning as string,
        category: row.category as string,
        example: row.example as string | null,
        source_song: row.source_song as string | null,
        date_learned: row.date_learned as string | null,
        status: (state?.status as CardStatus) || "new",
        state_id: state?.id || null,
      };
    });

    setCards(mapped);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchCards();
  }, [fetchCards]);

  const filtered = cards.filter(
    (c) => filter === "all" || c.category === filter
  );

  const current = filtered[currentIndex];

  const knownCount = filtered.filter((c) => c.status === "known").length;
  const reviewCount = filtered.filter((c) => c.status === "review").length;

  async function updateStatus(status: CardStatus) {
    if (!current) return;

    if (current.state_id) {
      await supabase
        .from("portuguese_card_state")
        .update({
          status,
          last_reviewed: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", current.state_id);
    } else {
      await supabase.from("portuguese_card_state").insert({
        card_id: current.id,
        status,
        last_reviewed: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }

    setCards((prev) =>
      prev.map((c) =>
        c.id === current.id ? { ...c, status } : c
      )
    );

    advance();
  }

  function advance() {
    setFlipped(false);
    setCurrentIndex((prev) =>
      prev + 1 >= filtered.length ? 0 : prev + 1
    );
  }

  function skip() {
    advance();
  }

  useEffect(() => {
    setCurrentIndex(0);
    setFlipped(false);
  }, [filter]);

  const categories: { key: Category; label: string }[] = [
    { key: "all", label: "All" },
    { key: "vocab", label: "Vocab" },
    { key: "grammar", label: "Grammar" },
    { key: "slang", label: "Slang" },
    { key: "song", label: "Song" },
  ];

  if (loading) {
    return (
      <main className="flex items-center justify-center min-h-screen">
        <p style={{ color: "var(--text-muted)" }}>Loading cards...</p>
      </main>
    );
  }

  return (
    <main className="max-w-lg mx-auto px-4 py-8">
      {/* Header */}
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold" style={{ color: "var(--accent)" }}>
          Azorean Portugues
        </h1>
        <p style={{ color: "var(--text-muted)" }} className="text-sm mt-1">
          Portuguese flashcards
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 justify-center mb-6 flex-wrap">
        {categories.map((cat) => (
          <button
            key={cat.key}
            onClick={() => setFilter(cat.key)}
            className="px-3 py-1.5 rounded-full text-sm font-medium transition-all"
            style={{
              background:
                filter === cat.key ? "var(--accent)" : "var(--bg-card)",
              color: filter === cat.key ? "#000" : "var(--text-muted)",
              border: `1px solid ${filter === cat.key ? "var(--accent)" : "var(--border)"}`,
            }}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Progress */}
      <div className="flex justify-between text-sm mb-4" style={{ color: "var(--text-muted)" }}>
        <span>{knownCount} known</span>
        <span>{reviewCount} review</span>
        <span>{filtered.length} total</span>
      </div>

      <div
        className="w-full rounded-full h-1.5 mb-6"
        style={{ background: "var(--bg-card)" }}
      >
        <div
          className="h-1.5 rounded-full transition-all duration-300"
          style={{
            background: "var(--accent)",
            width: filtered.length
              ? `${(knownCount / filtered.length) * 100}%`
              : "0%",
          }}
        />
      </div>

      {/* Card */}
      {current ? (
        <div className="animate-fade-in">
          <div
            onClick={() => setFlipped(!flipped)}
            className="rounded-2xl p-8 cursor-pointer transition-all min-h-[240px] flex flex-col items-center justify-center text-center"
            style={{
              background: "var(--bg-card)",
              border: `1px solid var(--border)`,
              boxShadow: flipped ? `0 0 30px ${("var(--accent-glow)")}` : "none",
            }}
          >
            {!flipped ? (
              <div key={`front-${current.id}-${currentIndex}`} className="animate-fade-in">
                <p className="text-3xl font-bold mb-3">{current.word}</p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {current.category}
                  {current.status !== "new" && ` · ${current.status}`}
                </p>
                <p className="text-xs mt-4" style={{ color: "var(--text-muted)" }}>
                  tap to flip
                </p>
              </div>
            ) : (
              <div key={`back-${current.id}-${currentIndex}`} className="animate-flip">
                <p className="text-xl font-semibold mb-3" style={{ color: "var(--accent)" }}>
                  {current.meaning}
                </p>
                {current.example && (
                  <p
                    className="text-sm italic mt-2"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {current.example}
                  </p>
                )}
                {current.source_song && (
                  <p
                    className="text-xs mt-3"
                    style={{ color: "var(--text-muted)" }}
                  >
                    from: {current.source_song}
                  </p>
                )}
                {current.date_learned && (
                  <p
                    className="text-xs mt-1"
                    style={{ color: "var(--text-muted)" }}
                  >
                    learned: {current.date_learned}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-3 mt-6">
            <button
              onClick={() => updateStatus("known")}
              className="flex-1 py-3 rounded-xl font-medium text-sm transition-all"
              style={{
                background: "var(--accent)",
                color: "#000",
              }}
            >
              Known
            </button>
            <button
              onClick={() => updateStatus("review")}
              className="flex-1 py-3 rounded-xl font-medium text-sm transition-all"
              style={{
                background: "var(--bg-card)",
                color: "var(--text)",
                border: "1px solid var(--border)",
              }}
            >
              Review
            </button>
            <button
              onClick={skip}
              className="flex-1 py-3 rounded-xl font-medium text-sm transition-all"
              style={{
                background: "var(--bg-card)",
                color: "var(--text-muted)",
                border: "1px solid var(--border)",
              }}
            >
              Skip
            </button>
          </div>

          {/* Card counter */}
          <p className="text-center text-xs mt-4" style={{ color: "var(--text-muted)" }}>
            {currentIndex + 1} / {filtered.length}
          </p>
        </div>
      ) : (
        <div className="text-center py-16" style={{ color: "var(--text-muted)" }}>
          <p className="text-lg mb-2">No cards found</p>
          <p className="text-sm">Run the seed script to add vocabulary</p>
        </div>
      )}
    </main>
  );
}
