import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Download, Mic2, Play, Loader2 } from "lucide-react";

const voiceOptions = [
  { id: "male-ar", label: "Male Voice", lang: "Arabic" },
  { id: "female-ar", label: "Female Voice", lang: "Arabic" },
  { id: "male-en", label: "Male Voice", lang: "English" },
  { id: "female-en", label: "Female Voice", lang: "English" },
  { id: "narrator", label: "Narrator Voice", lang: "Neutral" },
];

const emotionOptions = ["Calm", "Happy", "Dramatic", "Energetic", "Sad"];

const Index = () => {
  const [text, setText] = useState("");
  const [selectedVoice, setSelectedVoice] = useState(voiceOptions[0].id);
  const [emotion, setEmotion] = useState("Calm");
  const [pitch, setPitch] = useState([1]);
  const [speed, setSpeed] = useState([1]);
  const [clarity, setClarity] = useState([1]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const { toast } = useToast();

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
      // TODO: Implement TTS API call
      // For now, showing a placeholder
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      toast({
        title: "Coming Soon!",
        description: "Text-to-speech generation will be enabled once you add your ElevenLabs API key.",
      });
      
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: "There was an error generating speech. Please try again.",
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
      a.download = "speech.mp3";
      a.click();
    }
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
              <h2 className="text-xl font-semibold text-foreground">Choose Voice</h2>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {voiceOptions.map((voice) => (
                <button
                  key={voice.id}
                  onClick={() => setSelectedVoice(voice.id)}
                  className={`p-4 rounded-lg border-2 transition-all duration-200 text-left ${
                    selectedVoice === voice.id
                      ? "border-primary bg-primary/10 shadow-md"
                      : "border-border bg-secondary/50 hover:border-primary/50"
                  }`}
                >
                  <div className="font-medium text-foreground">{voice.label}</div>
                  <div className="text-xs text-muted-foreground mt-1">{voice.lang}</div>
                </button>
              ))}
            </div>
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
              <div className="bg-secondary/50 rounded-lg p-4 mb-4">
                <audio controls className="w-full" src={audioUrl}>
                  Your browser does not support the audio element.
                </audio>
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
