import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Download, Mic2, Play, Loader2 } from "lucide-react";

const emotionOptions = ["Calm", "Happy", "Dramatic", "Energetic", "Sad"];

const Index = () => {
  const [text, setText] = useState("");
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [emotion, setEmotion] = useState("Calm");
  const [pitch, setPitch] = useState([1]);
  const [speed, setSpeed] = useState([1]);
  const [clarity, setClarity] = useState([1]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const { toast } = useToast();

  // Load available voices
  useEffect(() => {
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      // Prioritize Arabic voices and high-quality voices
      const sortedVoices = voices.sort((a, b) => {
        const aIsArabic = a.lang.startsWith('ar');
        const bIsArabic = b.lang.startsWith('ar');
        if (aIsArabic && !bIsArabic) return -1;
        if (!aIsArabic && bIsArabic) return 1;
        return 0;
      });
      setAvailableVoices(sortedVoices);
      if (sortedVoices.length > 0 && !selectedVoice) {
        // Try to select an Arabic voice by default
        const arabicVoice = sortedVoices.find(v => v.lang.startsWith('ar'));
        setSelectedVoice(arabicVoice || sortedVoices[0]);
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, [selectedVoice]);

  const handleGenerate = async () => {
    if (!text.trim()) {
      toast({
        title: "Text Required",
        description: "Please enter some text to convert to speech.",
        variant: "destructive",
      });
      return;
    }

    if (!selectedVoice) {
      toast({
        title: "No voice available",
        description: "Please wait for voices to load or check browser compatibility",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    
    try {
      // Determine the best supported audio format
      const mimeTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4'
      ];
      
      let selectedMimeType = 'audio/webm';
      let fileExtension = 'webm';
      
      for (const mimeType of mimeTypes) {
        if (MediaRecorder.isTypeSupported(mimeType)) {
          selectedMimeType = mimeType;
          if (mimeType.includes('mp4')) {
            fileExtension = 'mp4';
          } else if (mimeType.includes('ogg')) {
            fileExtension = 'ogg';
          } else {
            fileExtension = 'webm';
          }
          break;
        }
      }

      // Create audio context for recording
      const audioContext = new AudioContext();
      const destination = audioContext.createMediaStreamDestination();
      const recorder = new MediaRecorder(destination.stream, { mimeType: selectedMimeType });
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: selectedMimeType });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        setIsGenerating(false);
        toast({
          title: "Speech generated!",
          description: "Your audio is ready to play and download.",
        });
      };

      // Start recording
      recorder.start();

      // Create utterance
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang; // Ensure language is set
      utterance.pitch = pitch[0];
      utterance.rate = speed[0];
      utterance.volume = clarity[0];

      // Apply emotion through pitch/rate adjustments
      switch (emotion.toLowerCase()) {
        case "happy":
          utterance.pitch *= 1.2;
          utterance.rate *= 1.1;
          break;
        case "dramatic":
          utterance.pitch *= 0.9;
          utterance.rate *= 0.9;
          break;
        case "energetic":
          utterance.rate *= 1.3;
          break;
        case "sad":
          utterance.pitch *= 0.8;
          utterance.rate *= 0.8;
          break;
      }

      utterance.onend = () => {
        setTimeout(() => {
          recorder.stop();
          window.speechSynthesis.cancel();
        }, 500);
      };

      utterance.onerror = (event) => {
        recorder.stop();
        setIsGenerating(false);
        toast({
          title: "Error",
          description: "Failed to generate speech. Please try again.",
          variant: "destructive",
        });
      };

      // Speak
      window.speechSynthesis.speak(utterance);
      
    } catch (error) {
      setIsGenerating(false);
      toast({
        title: "Error",
        description: "Failed to generate speech. Please try again.",
        variant: "destructive",
      });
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-64 overflow-y-auto">
              {availableVoices.map((voice, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedVoice(voice)}
                  className={`p-4 rounded-lg border-2 transition-all duration-200 text-left ${
                    selectedVoice?.name === voice.name
                      ? "border-primary bg-primary/10 shadow-md"
                      : "border-border bg-secondary/50 hover:border-primary/50"
                  }`}
                >
                  <div className="font-medium text-foreground">{voice.name}</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {voice.lang} {voice.localService ? '(Local)' : '(Online)'}
                  </div>
                </button>
              ))}
            </div>
            {availableVoices.length === 0 && (
              <p className="text-sm text-muted-foreground">Loading voices...</p>
            )}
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
