import { experimental_generateSpeech as generateSpeech } from "ai";

/** Speech through Vercel AI Gateway. On Vercel no separate API key is needed. */
export async function synthesize(text: string, voice: string, speed: number): Promise<Uint8Array> {
  const result = await generateSpeech({ model: "openai/tts-1", text, voice, speed, outputFormat: "mp3" });
  return result.audio.uint8Array;
}
