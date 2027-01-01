export const PART_LIMIT = 4096;
export const MAX_PARTS = 10;

export interface Segment {
  text: string;
  voice: string;
}

/** Split long text at paragraph or sentence ends so each part fits one generation. */
export function splitText(text: string, limit = PART_LIMIT): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > limit) {
    const window = rest.slice(0, limit);
    let cut = window.lastIndexOf("\n");
    if (cut < limit * 0.5) {
      const ends = [...window.matchAll(/[.!?؟。！？।]+["'”’)\]]*\s*/g)];
      const last = ends[ends.length - 1];
      cut = last ? last.index! + last[0].length : -1;
    }
    if (cut < limit * 0.5) cut = window.lastIndexOf(" ");
    if (cut <= 0) cut = limit;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** One rule per line: "written = spoken". Whole words only. */
export function applyPronunciations(text: string, rules: string): string {
  return rules.split("\n").reduce((out, line) => {
    const [from, ...to] = line.split("=");
    const word = from.trim();
    const spoken = to.join("=").trim();
    if (!word || !spoken) return out;
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(word)}(?![\\p{L}\\p{N}])`, "giu");
    return out.replace(pattern, () => spoken);
  }, text);
}

/** "[pause]" becomes an ellipsis, which the voice reads as a short break. */
export const applyPauses = (text: string) => text.replace(/\s*\[pause\]\s*/gi, " ... ");

/** Lines starting "A:" or "B:" switch between two voices. */
export function parseDialogue(text: string, voiceA: string, voiceB: string): Segment[] {
  const turns: Segment[] = [];
  let voice = voiceA;
  for (const raw of text.split("\n")) {
    const match = raw.match(/^\s*([ABab])\s*:\s*(.*)$/);
    if (match) voice = match[1].toUpperCase() === "A" ? voiceA : voiceB;
    const line = (match ? match[2] : raw).trim();
    if (!line) continue;
    const previous = turns[turns.length - 1];
    if (previous && previous.voice === voice) previous.text += "\n" + line;
    else turns.push({ text: line, voice });
  }
  return turns.flatMap((t) => splitText(t.text).map((text) => ({ text, voice: t.voice })));
}

const stamp = (seconds: number) => {
  const ms = Math.round(seconds * 1000);
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
};

/** Estimated subtitles: each part's length is shared out by sentence length. */
export function buildSrt(parts: { text: string; duration: number }[]): string {
  let start = 0;
  let index = 1;
  const blocks: string[] = [];
  for (const part of parts) {
    const sentences = (part.text.match(/[^.!?؟。！？\n]+[.!?؟。！？]*/g) ?? [part.text])
      .flatMap((s) => splitText(s, 90))
      .filter((s) => /[\p{L}\p{N}]/u.test(s));
    const total = sentences.reduce((sum, s) => sum + s.length, 0);
    let time = start;
    for (const sentence of sentences) {
      const end = time + (part.duration * sentence.length) / total;
      blocks.push(`${index++}\n${stamp(time)} --> ${stamp(end)}\n${sentence}\n`);
      time = end;
    }
    start += part.duration;
  }
  return blocks.join("\n");
}
