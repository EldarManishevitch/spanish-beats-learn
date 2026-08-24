import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Music, Sparkles } from "lucide-react";
import { toast } from "sonner";

const Auth = () => {
  const { user, loading, signInWithGoogle, signInWithPassword, signUpWithPassword } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) nav("/", { replace: true });
  }, [user, loading, nav]);

  const handleGoogle = async () => {
    try {
      await signInWithGoogle();
      nav("/", { replace: true });
    } catch (e) {
      // PocketBase needs the Google provider configured in its admin UI; if it
      // isn't, this is the path users fall back to the email form from.
      toast.error(
        e instanceof Error && e.message
          ? `Google sign in failed: ${e.message}`
          : "Google sign in failed. Try email and password below.",
      );
    }
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setSubmitting(true);
    try {
      if (mode === "signup") {
        await signUpWithPassword(email, password, displayName || undefined);
        toast.success("Account created.");
      } else {
        await signInWithPassword(email, password);
      }
      nav("/", { replace: true });
    } catch (err) {
      toast.error(
        err instanceof Error && err.message
          ? err.message
          : mode === "signup"
            ? "Could not create your account."
            : "Sign in failed. Check your email and password.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>Sign in to Ritmo — Learn Spanish through Latin music</title>
        <meta name="description" content="Sign in to Ritmo to save vocabulary and track your progress learning Spanish through Bachata and Reggaeton." />
        <link rel="canonical" href="/auth" />
        <meta property="og:title" content="Sign in to Ritmo" />
        <meta property="og:description" content="Sign in to Ritmo to save vocabulary, track your CEFR progress, and unlock the full catalog of Bachata and Reggaeton lessons." />
        <meta property="og:url" content="/auth" />
      </Helmet>
      <main className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-md glass rounded-2xl p-8 shadow-card-deep neon-border-pink animate-scale-in">
          <div className="flex flex-col items-center text-center mb-8">
            <div className="h-16 w-16 rounded-2xl bg-gradient-neon animate-gradient flex items-center justify-center shadow-neon-pink mb-4">
              <Music className="h-8 w-8 text-background" />
            </div>
            <h1 className="text-4xl font-bold neon-text mb-2">Ritmo — Learn Spanish through Latin music</h1>
            <p className="text-muted-foreground">למד ספרדית דרך באצ'אטה ורגאטון</p>
            <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-accent" />
              Bachata, Reggaeton & more
            </p>
          </div>
          <Button onClick={handleGoogle} size="lg" className="w-full bg-gradient-neon animate-gradient text-background font-semibold hover:opacity-90">
            Continue with Google
          </Button>

          <div className="flex items-center gap-3 my-6">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs uppercase tracking-widest text-muted-foreground">or</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={handleEmail} className="space-y-4">
            {mode === "signup" && (
              <div className="space-y-2">
                <Label htmlFor="displayName">Name</Label>
                <Input
                  id="displayName"
                  type="text"
                  autoComplete="name"
                  placeholder="Your name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={8}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={submitting} className="w-full bg-primary hover:bg-primary/90">
              {submitting
                ? mode === "signup" ? "Creating account…" : "Signing in…"
                : mode === "signup" ? "Create account" : "Sign in"}
            </Button>
          </form>

          <p className="text-sm text-muted-foreground text-center mt-4">
            {mode === "signup" ? "Already have an account?" : "New to Ritmo?"}{" "}
            <button
              type="button"
              className="text-primary hover:underline font-semibold"
              onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
            >
              {mode === "signup" ? "Sign in" : "Create one"}
            </button>
          </p>

          <p className="text-xs text-muted-foreground text-center mt-6">By continuing you agree to our terms.</p>
        </div>
      </main>
    </>
  );
};

export default Auth;
