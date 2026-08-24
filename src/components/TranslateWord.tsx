import { useEffect, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { savedWordsRepo } from "@/data/repositories";
import { Volume2, BookmarkPlus, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

type Result = {
  word: string;
  translation: string;
  is_slang: boolean;
  example?: string | null;
  pronunciation_hint?: string | null;
  source: "slang" | "cache" | "ai";
};

const cleanWord = (w: string) => w.toLowerCase().replace(/[¿¡!?.,;:""'()]/g, "").trim();

export const TranslateWord = ({
  word,
  songId,
  showHint = false,
  onInteract,
}: {
  word: string;
  songId?: string;
  showHint?: boolean;
  onInteract?: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();

  const cleaned = cleanWord(word);

  useEffect(() => {
    if (!open || result) return;
    setLoading(true);
    api<{ translation: string; pronunciation_hint?: string; is_slang: boolean }>("/api/translate", { body: { word: cleaned } })
      .then((data) => setResult({ word: cleaned, translation: data.translation, is_slang: data.is_slang, pronunciation_hint: data.pronunciation_hint, source: data.is_slang ? "slang" : "cache" }))
      .catch(() => toast.error("Translation failed"))
      .finally(() => setLoading(false));
  }, [open, cleaned, result]);

  const speak = () => {
    const u = new SpeechSynthesisUtterance(cleaned);
    u.lang = "es-MX";
    // Prefer a Latin American (Mexican) voice when available for Seseo pronunciation
    const voices = speechSynthesis.getVoices();
    const latam = voices.find((v) => /es[-_]MX/i.test(v.lang))
      || voices.find((v) => /es[-_](US|CO|AR|PE|CL|VE|EC|GT|CR|PA|DO|PR|UY|PY|BO|HN|NI|SV)/i.test(v.lang))
      || voices.find((v) => v.lang?.toLowerCase().startsWith("es") && !/es[-_]ES/i.test(v.lang));
    if (latam) u.voice = latam;
    u.rate = 0.85;
    speechSynthesis.speak(u);
  };

  const save = async () => {
    if (!user || !result) return;
    try {
      const existing = await savedWordsRepo.list({ filter: `user = "${user.id}" && word = "${cleaned}"` });
      const patch = { word: cleaned, english_meaning: result.translation, source_song: songId, is_slang: result.is_slang };
      if (existing[0]) await savedWordsRepo.update(existing[0].id, patch as never);
      else await savedWordsRepo.create({ user: user.id, ...patch } as never);
      toast.success("Saved to vocab");
    } catch {
      toast.error("Could not save");
    }
  };

  if (!cleaned) return <span>{word} </span>;

  const handleOpenChange = (v: boolean) => {
    setOpen(v);
    if (v) onInteract?.();
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button className={`relative hover:text-primary hover:underline decoration-dotted underline-offset-4 transition-colors cursor-pointer ${showHint ? "click-me-pulse text-primary" : ""}`}>
          {showHint && (
            <span className="click-me-badge" aria-hidden="true">Click me</span>
          )}
          {word}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 glass" align="center">
        {loading || !result ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-lg font-bold capitalize">{result.word}</h4>
              {result.is_slang && (
                <Badge className="bg-accent text-accent-foreground hover:bg-accent gap-1">
                  <Sparkles className="h-3 w-3" /> slang
                </Badge>
              )}
            </div>
            <p className="text-xl font-semibold text-primary">{result.translation}</p>
            {result.example && <p className="text-xs italic text-muted-foreground">"{result.example}"</p>}
            {result.pronunciation_hint && <p className="text-xs text-muted-foreground">{result.pronunciation_hint}</p>}
            <div className="flex gap-2 pt-2">
              <Button size="sm" variant="outline" onClick={speak} className="flex-1">
                <Volume2 className="h-3 w-3 mr-1" /> Hear
              </Button>
              {user && (
                <Button size="sm" onClick={save} className="flex-1 bg-primary hover:bg-primary/90">
                  <BookmarkPlus className="h-3 w-3 mr-1" /> Save
                </Button>
              )}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};
