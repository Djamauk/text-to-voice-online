import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Download, Trash2, Clock, Loader2 } from "lucide-react";

interface HistoryItem {
  id: string;
  text_snippet: string;
  voice: string;
  speed: number;
  language: string;
  created_at: string;
}

export const AudioHistory = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = async () => {
    if (!user) return;
    try {
      setHistory(await api<HistoryItem[]>("/history"));
    } catch (err) {
      console.error("Failed to fetch history:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [user]);

  const audioPath = (item: HistoryItem) => `/api/history/${item.id}/audio`;

  const handlePlay = (item: HistoryItem) => {
    new Audio(audioPath(item)).play();
  };

  const handleDownload = (item: HistoryItem) => {
    const a = document.createElement("a");
    a.href = audioPath(item);
    a.download = `speech-${item.voice}-${Date.now()}.mp3`;
    a.click();
  };

  const handleDelete = async (id: string) => {
    try {
      await api(`/history/${id}`, { method: "DELETE" });
      setHistory((prev) => prev.filter((h) => h.id !== id));
      toast({ title: "Deleted", description: "History entry removed." });
    } catch {
      toast({ title: "Error", description: "Failed to delete entry.", variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <p className="text-center text-muted-foreground py-6">
        No history yet. Generated audio will appear here.
      </p>
    );
  }

  return (
    <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
      {history.map((item) => (
        <div
          key={item.id}
          className="flex items-center justify-between gap-3 p-3 bg-secondary/30 rounded-lg"
        >
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{item.text_snippet}</p>
            <p className="text-xs text-muted-foreground">
              {item.voice} · {item.speed}x · {new Date(item.created_at).toLocaleDateString()}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handlePlay(item)} title="Play">
              <Clock className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDownload(item)} title="Download">
              <Download className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(item.id)} title="Delete">
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
};
