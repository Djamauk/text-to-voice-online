import { useState, useRef, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useQuota } from "@/hooks/useQuota";
import { useSubscription } from "@/hooks/useSubscription";
import { LanguageSelector } from "@/components/LanguageSelector";
import { detectLanguage, isLanguageSupported, getUnsupportedMessage } from "@/lib/languageUtils";
import { VoicePreview } from "@/components/VoicePreview";
import { AudioHistory } from "@/components/AudioHistory";
import { ThemeToggle } from "@/components/ThemeToggle";
import { supabase } from "@/integrations/supabase/client";
import { Download, Mic2, Play, Loader2, Square, LogOut, Zap, Crown, CreditCard, BarChart3, History } from "lucide-react";

const voiceOptions = [
  { id: "alloy", name: "Alloy", description: "Neutral & balanced" },
  { id: "echo", name: "Echo", description: "Warm & conversational" },
  { id: "fable", name: "Fable", description: "Expressive & British" },
  { id: "onyx", name: "Onyx", description: "Deep & authoritative" },
  { id: "nova", name: "Nova", description: "Friendly & upbeat" },
  { id: "shimmer", name: "Shimmer", description: "Clear & gentle" },
];

const MAX_TEXT_LENGTH = 4096;

const Index = () => {
  const [text, setText] = useState("");
  const [selectedVoice, setSelectedVoice] = useState("alloy");
  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [speed, setSpeed] = useState([1]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const { toast } = useToast();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [searchParams] = useSearchParams();
  
  const { user, session, signOut } = useAuth();
  const { quota, refetchQuota } = useQuota();
  const { subscription, refetchSubscription } = useSubscription();

  // Detect language from text input
  const detectedLanguage = useMemo(() => {
    return detectLanguage(text);
  }, [text]);

  // Auto-select detected language when text changes
  useEffect(() => {
    if (detectedLanguage && detectedLanguage !== "en" && text.length >= 5) {
      setSelectedLanguage(detectedLanguage);
    }
  }, [detectedLanguage, text]);

  // Check if current language selection allows TTS
  const canGenerateSpeech = isLanguageSupported(selectedLanguage);

  // Handle checkout success/cancel
  useEffect(() => {
    const checkout = searchParams.get("checkout");
    if (checkout === "success") {
      toast({
        title: "Subscription successful!",
        description: "Your subscription is now active. Enjoy your new plan!",
      });
      refetchSubscription();
      refetchQuota();
      // Clear the URL params
      window.history.replaceState({}, "", "/");
    } else if (checkout === "canceled") {
      toast({
        title: "Checkout canceled",
        description: "No changes were made to your subscription.",
        variant: "destructive",
      });
      window.history.replaceState({}, "", "/");
    }
  }, [searchParams, toast, refetchSubscription, refetchQuota]);

  const handleGenerate = async () => {
    if (!canGenerateSpeech) {
      toast({
        title: "Language Not Supported",
        description: getUnsupportedMessage(selectedLanguage),
        variant: "destructive",
      });
      return;
    }

    if (!text.trim()) {
      toast({
        title: "Text Required",
        description: "Please enter some text to convert to speech.",
        variant: "destructive",
      });
      return;
    }

    if (text.length > MAX_TEXT_LENGTH) {
      toast({
        title: "Text Too Long",
        description: `Text exceeds ${MAX_TEXT_LENGTH} character limit.`,
        variant: "destructive",
      });
      return;
    }

    if (!session?.access_token) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to generate speech.",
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
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            text,
            voice: selectedVoice,
            speed: speed[0],
          }),
        }
      );

      const data = await response.json();

      if (response.status === 401) {
        toast({
          title: "Authentication Error",
          description: "Your session has expired. Please sign in again.",
          variant: "destructive",
        });
        return;
      }

      if (response.status === 403) {
        toast({
          title: "Subscription Required",
          description: data.error || "An active subscription is required.",
          variant: "destructive",
        });
        return;
      }

      if (response.status === 429) {
        toast({
          title: "Daily Quota Exceeded",
          description: `You've used ${data.used}/${data.quota} generations today. Resets at midnight UTC.`,
          variant: "destructive",
        });
        return;
      }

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
      setAudioBase64(data.audioContent);

      // Save to history
      const snippet = text.substring(0, 100) + (text.length > 100 ? "..." : "");
      await supabase.from("tts_history").insert({
        user_id: user!.id,
        text_snippet: snippet,
        full_text: text,
        voice: selectedVoice,
        speed: speed[0],
        language: selectedLanguage,
        audio_base64: data.audioContent,
      });

      // Refresh quota after successful generation
      refetchQuota();

      toast({
        title: "Speech generated!",
        description: `Your audio is ready. ${data.usage?.remaining ?? 0} generations remaining today.`,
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

  const handleSignOut = async () => {
    await signOut();
    toast({
      title: "Signed out",
      description: "You have been successfully signed out.",
    });
  };

  const isOverLimit = text.length > MAX_TEXT_LENGTH;

  return (
    <div className="min-h-screen bg-gradient-subtle">
      {/* Header */}
      <header className="border-b border-border/50 backdrop-blur-sm bg-card/30">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-primary flex items-center justify-center shadow-glow">
                <Mic2 className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">Mr.Text-to-Speech Studio</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  Supports Arabic, English, and 50+ languages
                </p>
              </div>
            </div>
            
            {/* User info, subscription and quota */}
            <div className="flex items-center gap-4">
              {/* Subscription badge */}
              {subscription && (
                <Link to="/pricing">
                  <div className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                    subscription.subscribed 
                      ? "bg-primary/20 hover:bg-primary/30" 
                      : "bg-secondary/50 hover:bg-secondary/70"
                  }`}>
                    {subscription.subscribed ? (
                      <>
                        <Crown className="w-4 h-4 text-primary" />
                        <span className="text-sm font-medium text-foreground capitalize">
                          {subscription.plan}
                        </span>
                      </>
                    ) : (
                      <>
                        <CreditCard className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">Upgrade</span>
                      </>
                    )}
                  </div>
                </Link>
              )}

              {/* Analytics link */}
              <Link to="/analytics">
                <div className="hidden sm:flex items-center gap-2 bg-secondary/50 hover:bg-secondary/70 px-3 py-1.5 rounded-lg cursor-pointer transition-colors">
                  <BarChart3 className="w-4 h-4 text-primary" />
                  <span className="text-sm text-muted-foreground">Analytics</span>
                </div>
              </Link>
              
              {quota && (
                <div className="hidden sm:flex items-center gap-2 bg-secondary/50 px-3 py-1.5 rounded-lg">
                  <Zap className="w-4 h-4 text-primary" />
                  <span className="text-sm text-foreground">
                    <span className="font-semibold">{quota.remaining}</span>
                    <span className="text-muted-foreground">/{quota.quota} today</span>
                  </span>
                </div>
              )}
              <ThemeToggle />
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground hidden md:block">
                  {user?.email}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSignOut}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline ml-2">Sign out</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="space-y-8">
          {/* Quota Banner (Mobile) */}
          {quota && (
            <div className="sm:hidden bg-card rounded-lg p-4 border border-border/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-foreground">Daily Quota</span>
              </div>
              <div className="text-right">
                <span className="text-lg font-bold text-foreground">{quota.remaining}</span>
                <span className="text-sm text-muted-foreground"> / {quota.quota}</span>
              </div>
            </div>
          )}

          {/* Step 1: Text Input */}
          <section className="bg-card rounded-xl p-6 shadow-lg border border-border/50">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">1</div>
              <h2 className="text-xl font-semibold text-foreground">Enter Text to Convert into Speech</h2>
            </div>
            <Textarea
              placeholder="Type or paste the text you want to convert.
Example: 'مرحباً بكم في تطبيق تحويل النص إلى كلام' or 'Welcome to the demo of our AI voice generator.'"
              className={`min-h-[200px] text-base resize-none ${isOverLimit ? "border-destructive focus-visible:ring-destructive" : ""}`}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="flex justify-between items-center mt-2">
              <p className={`text-sm ${isOverLimit ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                {text.length.toLocaleString()} / {MAX_TEXT_LENGTH.toLocaleString()} characters
                {isOverLimit && " (limit exceeded)"}
              </p>
            </div>
          </section>

          {/* Step 2: Language Selection */}
          <section className="bg-card rounded-xl p-6 shadow-lg border border-border/50">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">2</div>
              <h2 className="text-xl font-semibold text-foreground">Select Language</h2>
            </div>
            <LanguageSelector 
              value={selectedLanguage} 
              onChange={setSelectedLanguage}
              detectedLanguage={detectedLanguage}
            />
          </section>

          {/* Step 3: Voice Selection */}
          <section className="bg-card rounded-xl p-6 shadow-lg border border-border/50">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">3</div>
              <h2 className="text-xl font-semibold text-foreground">Choose Voice</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {voiceOptions.map((voice) => (
                <button
                  key={voice.id}
                  onClick={() => setSelectedVoice(voice.id)}
                  className={`p-4 rounded-lg text-left transition-all relative ${
                    selectedVoice === voice.id
                      ? "bg-primary text-primary-foreground shadow-md ring-2 ring-primary"
                      : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                  }`}
                  aria-pressed={selectedVoice === voice.id}
                  role="radio"
                  aria-checked={selectedVoice === voice.id}
                >
                  <VoicePreview voiceId={voice.id} />
                  <div className="font-medium">{voice.name}</div>
                  <div className={`text-xs mt-1 ${selectedVoice === voice.id ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                    {voice.description}
                  </div>
                  </div>
                </button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              All voices support multilingual text. The AI automatically detects and pronounces your text correctly.
            </p>
          </section>

          {/* Step 4: Speed Setting */}
          <section className="bg-card rounded-xl p-6 shadow-lg border border-border/50">
            <div className="flex items-center gap-2 mb-6">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">4</div>
              <h2 className="text-xl font-semibold text-foreground">Adjust Speed</h2>
            </div>
            
            <div>
              <div className="flex justify-between items-center mb-3">
                <label className="text-sm font-medium text-foreground">Playback Speed</label>
                <span className="text-sm text-muted-foreground">{speed[0].toFixed(2)}x</span>
              </div>
              <Slider
                value={speed}
                onValueChange={setSpeed}
                min={0.25}
                max={4}
                step={0.25}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-2">
                <span>Slower (0.25x)</span>
                <span>Normal (1x)</span>
                <span>Faster (4x)</span>
              </div>
            </div>
          </section>

          {/* Step 5: Generate */}
          <section className="bg-card rounded-xl p-6 shadow-lg border border-border/50">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">5</div>
              <h2 className="text-xl font-semibold text-foreground">Generate Speech</h2>
            </div>
            
            <Button
              onClick={handleGenerate}
              disabled={isGenerating || !text.trim() || isOverLimit || (quota?.remaining === 0) || !canGenerateSpeech}
              variant="studio"
              size="lg"
              className="w-full h-14 text-lg"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating Speech...
                </>
              ) : !canGenerateSpeech ? (
                "Language not supported for speech"
              ) : quota?.remaining === 0 ? (
                "Daily quota reached"
              ) : (
                <>
                  <Play className="w-5 h-5" />
                  Generate Speech
                </>
              )}
            </Button>
            {quota?.remaining === 0 && (
              <div className="text-center mt-3">
                <p className="text-sm text-muted-foreground mb-2">
                  Your daily quota resets at midnight UTC.
                </p>
                <Link to="/pricing">
                  <Button variant="outline" size="sm">
                    <Crown className="w-4 h-4 mr-2" />
                    Upgrade for more generations
                  </Button>
                </Link>
              </div>
            )}
          </section>

          {/* Audio Output Section */}
          {audioUrl && (
            <section className="bg-card rounded-xl p-6 shadow-lg border border-border/50 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <h2 className="text-xl font-semibold text-foreground mb-4">Audio Output</h2>
              
              {/* Audio Player */}
              <div className="bg-secondary/50 rounded-lg p-4 mb-4">
                <audio
                  ref={audioRef}
                  controls
                  className="w-full"
                  src={audioUrl}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                >
                  Your browser does not support the audio element.
                </audio>
                {isPlaying && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleStop}
                    className="mt-3"
                  >
                    <Square className="w-4 h-4 mr-2" />
                    Stop Playback
                  </Button>
                )}
              </div>

              {/* Download Button */}
              <Button
                onClick={handleDownload}
                variant="outline"
                className="w-full"
                size="lg"
              >
                <Download className="w-5 h-5" />
                Download MP3
              </Button>
            </section>
          )}

          {/* Audio History */}
          <section className="bg-card rounded-xl p-6 shadow-lg border border-border/50">
            <button
              className="flex items-center gap-2 w-full text-left"
              onClick={() => setShowHistory(!showHistory)}
            >
              <History className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-semibold text-foreground">Generation History</h2>
              <span className="ml-auto text-muted-foreground text-sm">{showHistory ? "Hide" : "Show"}</span>
            </button>
            {showHistory && (
              <div className="mt-4">
                <AudioHistory />
              </div>
            )}
          </section>
        </div>
        </div>
      </main>
    </div>
  );
};

export default Index;
