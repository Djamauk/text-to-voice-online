import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Download, Mic2, Play, Loader2 } from "lucide-react";

const emotionOptions = ["Calm", "Happy", "Dramatic", "Energetic", "Sad"];

const Index = () => {
  const [text, setText] = useState("");
  const [emotion, setEmotion] = useState("Calm");
  const [pitch, setPitch] = useState([1]);
  const [speed, setSpeed] = useState([1]);
  const [clarity, setClarity] = useState([1]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const { toast } = useToast();

  // Backend-powered multilingual TTS (no browser voice loading needed)

  const handleGenerate = async () => {
    if (!text.trim()) {
      toast({
        title: "Text Required",
        description: "Please enter some text to convert to speech.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/text-to-speech`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({
            text,
            // Voice and speed hints for the backend model
            voice: "alloy",
            speed: speed[0],
          }),
        },
      );

      const data = await response.json();

      if (!response.ok || !data.audioContent) {
        throw new Error(data.error || "Failed to generate speech");
      }

      const byteCharacters = atob(data.audioContent);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: "audio/mpeg" });
      const url = URL.createObjectURL(blob);

      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });

      toast({
        title: "Speech generated!",
        description: "Your audio is ready to play and download.",
      });
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "Failed to generate speech. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleDownload = () => {
    if (audioUrl) {
      const a = document.createElement("a");
      a.href = audioUrl;
      a.download = `speech-${Date.now()}.mp3`;
      a.click();
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
  };

  return (
    <div className="min-h-screen bg-gradient-subtle">
      {/* Header */}
      <header className="border-b border-border/50 backdrop-blur-sm bg-card/30">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-primary flex items-center justify-center shadow-glow">
              <Mic2 className="w-5 h-5 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">Mr.Text-to-Speech Studio</h1>
          </div>
          <p className="text-muted-foreground mt-2">Convert text into high-quality, natural speech with Arabic dialect support</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="space-y-8">
          {/* Step 1: Text Input */}
          <section className="bg-card rounded-xl p-6 shadow-lg border border-border/50">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">1</div>
              <h2 className="text-xl font-semibold text-foreground">Enter Text to Convert into Speech</h2>
            </div>
            <Textarea
              placeholder="Type or paste the text you want to convert.
Example: 'مرحباً بكم في تطبيق تحويل النص إلى كلام' or 'Welcome to the demo of our AI voice generator.'"
              className="min-h-[200px] text-base resize-none"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <p className="text-sm text-muted-foreground mt-2">{text.length} characters</p>
          </section>

          {/* Step 2: Voice Selection */}
          <section className="bg-card rounded-xl p-6 shadow-lg border border-border/50">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">2</div>
              <h2 className="text-xl font-semibold text-foreground">Voice & Language</h2>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Voices are generated by our AI backend with automatic language detection
              and tuning for Arabic (Gulf, Najdi, Hejazi), Modern Standard Arabic,
              and other languages like English and French. Just type your text and
              we&apos;ll pick the best-sounding voice for you.
            </p>
          </section>

          {/* Step 3: Voice Settings */}
          <section className="bg-card rounded-xl p-6 shadow-lg border border-border/50">
            <div className="flex items-center gap-2 mb-6">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">3</div>
              <h2 className="text-xl font-semibold text-foreground">Adjust Voice Settings</h2>
            </div>
            
            <div className="space-y-6">
              {/* Emotion */}
              <div>
                <label className="text-sm font-medium text-foreground mb-3 block">Emotion</label>
                <div className="flex flex-wrap gap-2">
                  {emotionOptions.map((emo) => (
                    <button
                      key={emo}
                      onClick={() => setEmotion(emo)}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                        emotion === emo
                          ? "bg-primary text-primary-foreground shadow-md"
                          : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                      }`}
                    >
                      {emo}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pitch */}
              <div>
                <div className="flex justify-between items-center mb-3">
                  <label className="text-sm font-medium text-foreground">Pitch</label>
                  <span className="text-sm text-muted-foreground">{pitch[0].toFixed(1)}x</span>
                </div>
                <Slider
                  value={pitch}
                  onValueChange={setPitch}
                  min={0.5}
                  max={2}
                  step={0.1}
                  className="w-full"
                />
              </div>

              {/* Speed */}
              <div>
                <div className="flex justify-between items-center mb-3">
                  <label className="text-sm font-medium text-foreground">Speed</label>
                  <span className="text-sm text-muted-foreground">{speed[0].toFixed(1)}x</span>
                </div>
                <Slider
                  value={speed}
                  onValueChange={setSpeed}
                  min={0.5}
                  max={2}
                  step={0.1}
                  className="w-full"
                />
              </div>

              {/* Clarity */}
              <div>
                <div className="flex justify-between items-center mb-3">
                  <label className="text-sm font-medium text-foreground">Clarity</label>
                  <span className="text-sm text-muted-foreground">{clarity[0].toFixed(1)}x</span>
                </div>
                <Slider
                  value={clarity}
                  onValueChange={setClarity}
                  min={0.5}
                  max={2}
                  step={0.1}
                  className="w-full"
                />
              </div>
            </div>
          </section>

          {/* Step 4: Generate */}
          <section className="bg-card rounded-xl p-6 shadow-lg border border-border/50">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">4</div>
              <h2 className="text-xl font-semibold text-foreground">Generate Speech</h2>
            </div>
            
            <Button
              onClick={handleGenerate}
              disabled={isGenerating || !text.trim()}
              variant="studio"
              size="lg"
              className="w-full h-14 text-lg"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating Speech...
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" />
                  Generate Speech
                </>
              )}
            </Button>
          </section>

          {/* Audio Output Section */}
          {audioUrl && (
            <section className="bg-card rounded-xl p-6 shadow-lg border border-border/50 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <h2 className="text-xl font-semibold text-foreground mb-4">Audio Output</h2>
              
              {/* Audio Player */}
              <div className="bg-secondary/50 rounded-lg p-4 mb-4 flex flex-col gap-3">
                <audio
                  ref={audioRef}
                  controls
                  className="w-full"
                  src={audioUrl}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                >
                  Your browser does not support the audio element.
                </audio>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleStop}
                  disabled={!isPlaying}
                >
                  Stop Playback
                </Button>
              </div>

              {/* Download Button */}
              <Button
                onClick={handleDownload}
                variant="outline"
                className="w-full"
                size="lg"
              >
                <Download className="w-5 h-5" />
                Download Audio
              </Button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
};

export default Index;
