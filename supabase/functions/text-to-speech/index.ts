import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Valid voice options
const VALID_VOICES = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"];
const MAX_TEXT_LENGTH = 4096;
const MIN_SPEED = 0.25;
const MAX_SPEED = 4.0;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function toBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 8192)));
  }
  return btoa(binary);
}

async function synthesize(input: string, voice: string, speed: number): Promise<ArrayBuffer> {
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) throw new Error("Server configuration error");
  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "tts-1", input, voice, response_format: "mp3", speed }),
  });
  if (!response.ok) {
    console.error("OpenAI TTS error:", response.status, await response.text());
    throw new Error("The voice service could not generate this audio. Please try again.");
  }
  return await response.arrayBuffer();
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Extract JWT token from Authorization header
    const body = await req.json();

    // Voice samples: fixed text, cached, no sign-in needed, never counted.
    if (body.preview === true) {
      if (!VALID_VOICES.includes(body.voice)) return json({ error: "Invalid voice" }, 400);
      const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      const path = `${body.voice}.mp3`;
      const cached = await admin.storage.from("voice-previews").download(path);
      if (cached.data) return json({ audioContent: toBase64(await cached.data.arrayBuffer()) });
      const name = body.voice[0].toUpperCase() + body.voice.slice(1);
      const audio = await synthesize(`Hello, I'm ${name}. This is how I sound when I read your text.`, body.voice, 1);
      await admin.storage.from("voice-previews").upload(path, audio, { contentType: "audio/mpeg", upsert: true });
      return json({ audioContent: toBase64(audio) });
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Authentication required" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const token = authHeader.replace("Bearer ", "");

    // Initialize Supabase client with service role for database operations
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify JWT and get user
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      console.error("Auth error:", authError);
      return new Response(
        JSON.stringify({ error: "Invalid or expired token" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { text, voice, speed } = body;

    // Input validation
    if (!text || typeof text !== "string") {
      return new Response(
        JSON.stringify({ error: "Text is required and must be a string" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (text.length === 0) {
      return new Response(
        JSON.stringify({ error: "Text cannot be empty" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (text.length > MAX_TEXT_LENGTH) {
      return new Response(
        JSON.stringify({ 
          error: `Text exceeds ${MAX_TEXT_LENGTH} character limit. Current length: ${text.length}` 
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Validate voice
    const selectedVoice = voice || "alloy";
    if (!VALID_VOICES.includes(selectedVoice)) {
      return new Response(
        JSON.stringify({ 
          error: `Invalid voice. Must be one of: ${VALID_VOICES.join(", ")}` 
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Validate speed
    const selectedSpeed = typeof speed === "number" ? speed : 1;
    if (selectedSpeed < MIN_SPEED || selectedSpeed > MAX_SPEED) {
      return new Response(
        JSON.stringify({ 
          error: `Speed must be between ${MIN_SPEED} and ${MAX_SPEED}. Received: ${selectedSpeed}` 
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Check subscription and quota
    const { data: quotaResult, error: quotaError } = await supabase.rpc(
      "check_and_increment_usage",
      {
        p_user_id: user.id,
        p_characters: text.length,
      }
    );

    if (quotaError) {
      console.error("Quota check error:", quotaError);
      return new Response(
        JSON.stringify({ error: "Failed to check usage quota" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!quotaResult.allowed) {
      const statusCode = quotaResult.error === "Daily quota exceeded" ? 429 : 403;
      return new Response(
        JSON.stringify({ 
          error: quotaResult.error,
          used: quotaResult.used,
          quota: quotaResult.quota,
        }),
        {
          status: statusCode,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log(`Generating TTS for user ${user.id}: ${text.length} chars`);

    let audio: ArrayBuffer;
    try {
      audio = await synthesize(text, selectedVoice, selectedSpeed);
    } catch (error) {
      await supabase.rpc("refund_usage", { p_user_id: user.id, p_characters: text.length });
      throw error;
    }
    const base64Audio = toBase64(audio);

    console.log(`TTS generated successfully for user ${user.id}. Remaining quota: ${quotaResult.remaining}`);

    return new Response(
      JSON.stringify({ 
        audioContent: base64Audio,
        usage: {
          used: quotaResult.used,
          quota: quotaResult.quota,
          remaining: quotaResult.remaining,
        }
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("TTS error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
