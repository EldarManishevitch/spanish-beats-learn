import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { savedWordsRepo } from "@/data/repositories";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { BookOpen, Volume2, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";

type V = { id: string; word: string; english_meaning: string; is_slang: boolean };

const Vocab = () => {
  const { user } = useAuth();
  const [vocab, setVocab] = useState<V[]>([]);

  const load = () => {
    if (!user) return;
    // Repo default sort is '-created', matching the old created_at desc order.
    savedWordsRepo
      .list({ filter: `user = "${user.id}"` })
      .then((rows) => setVocab(rows.map((r) => ({
        id: r.id,
        word: r.word,
        english_meaning: r.english_meaning,
        is_slang: !!r.is_slang,
      }))))
      .catch(() => setVocab([]));
  };

  useEffect(load, [user]);

  const speak = (w: string) => {
    const u = new SpeechSynthesisUtterance(w);
    u.lang = "es-ES"; u.rate = 0.85;
    speechSynthesis.speak(u);
  };

  const remove = async (id: string) => {
    try {
      await savedWordsRepo.remove(id);
    } catch {
      toast.error("Could not remove that word.");
      return;
    }
    toast.success("Removed");
    load();
  };

  const slang = vocab.filter((v) => v.is_slang);
  const standard = vocab.filter((v) => !v.is_slang);

  const Section = ({ title, items, icon: Icon }: { title: string; items: V[]; icon: any }) => (
    <section className="mb-10">
      <div className="flex items-center gap-2 mb-4">
        <Icon className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold">{title}</h2>
        <Badge variant="outline">{items.length}</Badge>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing here yet.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((v) => (
            <Card key={v.id} className="glass p-4 hover:shadow-neon-pink transition-shadow">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <h3 className="font-bold text-lg capitalize">{v.word}</h3>
                  <p className="text-primary text-lg">{v.english_meaning}</p>
                </div>
                {v.is_slang && <Badge className="bg-accent text-accent-foreground">slang</Badge>}
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => speak(v.word)} className="flex-1" aria-label={`Hear ${v.word} pronounced`}>
                  <Volume2 className="h-3 w-3 mr-1" />Hear
                </Button>
                <Button size="sm" variant="ghost" onClick={() => remove(v.id)} aria-label={`Remove ${v.word} from vocabulary`}>
                  <Trash2 className="h-3 w-3 text-destructive" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <AppLayout>
      <Helmet>
        <title>My Spanish vocabulary — Ritmo</title>
        <meta name="description" content="Your saved Spanish words and urban slang from Bachata, Reggaeton, and Latin trap — review and master what you've learned." />
        <link rel="canonical" href="/vocab" />
        <meta property="og:title" content="My Spanish vocabulary — Ritmo" />
        <meta property="og:description" content="Browse the Spanish words and slang you've saved from Latin music lyrics, with translations and audio pronunciation." />
        <meta property="og:url" content="/vocab" />
        <meta property="og:type" content="website" />
      </Helmet>
      <h1 className="text-4xl font-bold mb-2 neon-text">My Vocab</h1>
      <p className="text-muted-foreground mb-8">Words you've collected from songs.</p>

      {vocab.length === 0 ? (
        <Card className="glass p-12 text-center">
          <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
          <p className="text-muted-foreground">Open a song and click words to save them.</p>
        </Card>
      ) : (
        <>
          <Section title="Urban Slang" items={slang} icon={Sparkles} />
          <Section title="Standard Words" items={standard} icon={BookOpen} />
        </>
      )}
    </AppLayout>
  );
};

export default Vocab;
