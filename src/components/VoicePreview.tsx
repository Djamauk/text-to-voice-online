import { useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Volume2, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const PREVIEW_TEXT: Record<string, string> = {
  alloy: "Hello, I'm Alloy. I have a neutral and balanced voice.",
  echo: "Hello, I'm Echo. I have a warm and conversational tone.",
  fable: "Hello, I'm Fable. I have an expressive British accent.",
  onyx: "Hello, I'm Onyx. I have a deep and authoritative voice.",
  nova: "Hello, I'm Nova. I have a friendly and upbeat voice.",
  shimmer: "Hello, I'm Shimmer. I have a clear and gentle voice.",
};

interface VoicePreviewProps {
  voiceId: string;
}

export const VoicePreview = ({ voiceId }: VoicePreviewProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const { session } = useAuth();
  const { toast } = useToast();

  const handlePreview = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!session?.access_token) return;

    setIsLoading(true);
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
            text: PREVIEW_TEXT[voiceId] || "Hello, this is a voice preview.",
            voice: voiceId,
            speed: 1,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        toast({
          title: "Preview unavailable",
          description: data.error || "Could not generate preview.",
          variant: "destructive",
        });
        return;
      }

      const byteCharacters = atob(data.audioContent);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const blob = new Blob([new Uint8Array(byteNumbers)], { type: "audio/mpeg" });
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
    >
      {isLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Volume2 className="w-3 h-3" />}
    </Button>
  );
};
