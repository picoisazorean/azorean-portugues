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

  // Category mapping from section headers
  const categoryMap: Record<string, string> = {
    "conversational / everyday": "vocab",
    "places & travel": "vocab",
    "real estate / legal": "vocab",
    "nature / geography": "vocab",
    "body & wellness": "vocab",
    "community / culture": "vocab",
    "grammar patterns": "grammar",
  };

  // Song vocab section detection
  const songVocabPattern = /^(?:\*\*)?Vocab(?:\s+(?:learned\s+)?from|\/grammar\s+gaps\s+from)\s+(.+?)(?:\*\*)?:?\s*$/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Detect start of Vocabulary Log
    if (line.match(/^## Vocabulary Log/)) {
      inVocabLog = true;
      continue;
    }

    // Detect song vocab sections
    const songMatch = line.match(songVocabPattern);
    if (songMatch) {
      currentCategory = "song";
      continue;
    }

    // Detect end of Vocabulary Log (next ## section that isn't a sub-section)
    if (inVocabLog && line.match(/^## /) && !line.match(/^## Vocabulary Log/)) {
      // Check if it's Grammar Patterns — include that too
      if (line.match(/^## Grammar Patterns/)) {
        currentCategory = "grammar";
        continue;
      }
      // Check for Songs Repository — parse song vocab from there
      if (line.match(/^## Songs Repository/)) {
        inVocabLog = false;
        // Keep parsing for song vocab
        continue;
      }
      inVocabLog = false;
      continue;
    }

    // Detect sub-section headers within Vocabulary Log
    if (inVocabLog && line.match(/^### /)) {
      const header = line.replace(/^###\s+/, "").toLowerCase();
      currentCategory = categoryMap[header] || "vocab";
      continue;
    }

    // Parse vocab entries: - **word** | meaning | date | context
    if (inVocabLog && line.match(/^- \*\*[^*]+\*\*/)) {
      const match = line.match(
        /^- \*\*([^*]+)\*\*\s*\|\s*([^|]+?)(?:\s*\|\s*(\d{4}-\d{2}-\d{2}))?(?:\s*\|\s*(.+?))?$/
      );
      if (match) {
        const word = match[1].trim();
        const meaning = match[2].trim();
        const dateLearned = match[3] || null;
        const context = match[4]?.trim() || null;

        // Skip non-word entries like "dating ladder:"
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

    // Parse song vocab: - word = meaning
    if (currentCategory === "song" && line.match(/^- [a-záàâãéèêíïóôõúüç]/i)) {
      const match = line.match(/^- ([^=]+?)\s*=\s*(.+?)(?:\s*\(.*\))?$/);
      if (match) {
        const word = match[1].trim();
        const meaning = match[2].trim();

        entries.push({
          word,
          meaning,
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

async function seed() {
  const mdPath = path.resolve(
    process.env.HOME || "~",
    ".openclaw/workspace/memory/portuguese-learning.md"
  );

  console.log(`Parsing: ${mdPath}`);
  const entries = parseMarkdown(mdPath);
  console.log(`Found ${entries.length} vocabulary entries`);

  if (entries.length === 0) {
    console.log("No entries found. Check the markdown file format.");
    return;
  }

  let upserted = 0;
  let errors = 0;

  for (const entry of entries) {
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
    } else {
      upserted++;
    }
  }

  console.log(`Done: ${upserted} upserted, ${errors} errors`);
}

seed().catch(console.error);
