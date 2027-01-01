import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Volume2, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export const VoicePreview = ({ voiceId }: { voiceId: string }) => {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handlePreview = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsLoading(true);
    try {
      await new Audio(`/api/preview/${voiceId}`).play();
    } catch {
      toast({ title: "Preview unavailable", description: "Please try again later.", variant: "destructive" });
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
