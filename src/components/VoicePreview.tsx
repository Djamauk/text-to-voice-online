import { useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { base64ToBytes, mp3Blob } from "@/lib/audio";
import { Volume2, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface VoicePreviewProps {
  voiceId: string;
}

export const VoicePreview = ({ voiceId }: VoicePreviewProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handlePreview = async (e: React.MouseEvent) => {
    e.stopPropagation();

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("text-to-speech", {
        // "text" is only used by the older function version; the new one ignores it.
        body: { preview: true, voice: voiceId, text: `Hello, I'm ${voiceId}. This is how I sound.` },
      });
      if (error || !data?.audioContent) {
        toast({ title: "Preview unavailable", description: "Please try again later.", variant: "destructive" });
        return;
      }
      const blob = mp3Blob([base64ToBytes(data.audioContent)]);
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.play();
      audio.onended = () => URL.revokeObjectURL(url);
    } catch {
      toast({ title: "Error", description: "Failed to play preview.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-6 w-6 absolute top-2 right-2"
      onClick={handlePreview}
      disabled={isLoading}
      title="Preview voice"
      aria-label={`Preview ${voiceId}`}
    >
      {isLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Volume2 className="w-3 h-3" />}
    </Button>
  );
};
