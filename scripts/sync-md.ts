// Sync script — same as seed but designed for repeated runs.
// Upserts new/updated words, never deletes existing ones.

import * as fs from "fs";
import * as path from "path";
import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../.env.local") });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
);

interface VocabEntry {
  word: string;
  meaning: string;
  category: string;
  example: string | null;
  source_song: string | null;
  date_learned: string | null;
}

function parseMarkdown(filePath: string): VocabEntry[] {
  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split("\n");
  const entries: VocabEntry[] = [];

  let inVocabLog = false;
  let currentCategory = "vocab";

  const categoryMap: Record<string, string> = {
    "conversational / everyday": "vocab",
    "places & travel": "vocab",
    "real estate / legal": "vocab",
    "nature / geography": "vocab",
    "body & wellness": "vocab",
    "community / culture": "vocab",
    "grammar patterns": "grammar",
  };

  const songVocabPattern = /^(?:\*\*)?Vocab(?:\s+(?:learned\s+)?from|\/grammar\s+gaps\s+from)\s+(.+?)(?:\*\*)?:?\s*$/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.match(/^## Vocabulary Log/)) {
      inVocabLog = true;
      continue;
    }

    const songMatch = line.match(songVocabPattern);
    if (songMatch) {
      currentCategory = "song";
      continue;
    }

    if (inVocabLog && line.match(/^## /) && !line.match(/^## Vocabulary Log/)) {
      if (line.match(/^## Grammar Patterns/)) {
        currentCategory = "grammar";
        continue;
      }
      if (line.match(/^## Songs Repository/)) {
        inVocabLog = false;
        continue;
      }
      inVocabLog = false;
      continue;
    }

    if (inVocabLog && line.match(/^### /)) {
      const header = line.replace(/^###\s+/, "").toLowerCase();
      currentCategory = categoryMap[header] || "vocab";
      continue;
    }

    if (inVocabLog && line.match(/^- \*\*[^*]+\*\*/)) {
      const match = line.match(
        /^- \*\*([^*]+)\*\*\s*\|\s*([^|]+?)(?:\s*\|\s*(\d{4}-\d{2}-\d{2}))?(?:\s*\|\s*(.+?))?$/
      );
      if (match) {
        const word = match[1].trim();
        const meaning = match[2].trim();
        const dateLearned = match[3] || null;
        const context = match[4]?.trim() || null;

        if (word.includes(":")) continue;

        entries.push({
          word,
          meaning,
          category: currentCategory,
          example: context,
          source_song: null,
          date_learned: dateLearned,
        });
      }
    }

    if (currentCategory === "song" && line.match(/^- [a-záàâãéèêíïóôõúüç]/i)) {
      const match = line.match(/^- ([^=]+?)\s*=\s*(.+?)(?:\s*\(.*\))?$/);
      if (match) {
        entries.push({
          word: match[1].trim(),
          meaning: match[2].trim(),
          category: "song",
          example: null,
          source_song: "Morena Bonita",
          date_learned: "2026-03-28",
        });
      }
    }
  }

  return entries;
}

async function sync() {
  const mdPath = path.resolve(
    process.env.HOME || "~",
    ".openclaw/workspace/memory/portuguese-learning.md"
  );

  console.log(`Syncing from: ${mdPath}`);
  const entries = parseMarkdown(mdPath);
  console.log(`Found ${entries.length} entries in markdown`);

  // Get existing words to show what's new
  const { data: existing } = await supabase
    .from("portuguese_vocab")
    .select("word");
  const existingWords = new Set((existing || []).map((r: { word: string }) => r.word));

  let added = 0;
  let updated = 0;
  let errors = 0;

  for (const entry of entries) {
    const isNew = !existingWords.has(entry.word);

    const { error } = await supabase
      .from("portuguese_vocab")
      .upsert(
        {
          word: entry.word,
          meaning: entry.meaning,
          category: entry.category,
          example: entry.example,
          source_song: entry.source_song,
          date_learned: entry.date_learned,
        },
        { onConflict: "word" }
      );

    if (error) {
      console.error(`Error upserting "${entry.word}":`, error.message);
      errors++;
    } else if (isNew) {
      console.log(`  + ${entry.word}`);
      added++;
    } else {
      updated++;
    }
  }

  console.log(`Done: ${added} new, ${updated} updated, ${errors} errors`);
}

sync().catch(console.error);
