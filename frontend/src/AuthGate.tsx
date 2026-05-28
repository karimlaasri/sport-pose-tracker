import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [message, setMessage] = useState<string>("");
  
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");

  useEffect(() => {
    let stopListening: (() => void) | null = null;

    async function initAuth() {
      const sessionResult = await supabase.auth.getSession();
      const session = sessionResult.data.session;

      setUserEmail(session?.user?.email ?? null);
      setIsLoading(false);

      const listener = supabase.auth.onAuthStateChange((_event, newSession) => {
        setUserEmail(newSession?.user?.email ?? null);
      });

      stopListening = () => {
        listener.data.subscription.unsubscribe();
      };
    }

    initAuth();

    return () => {
      if (stopListening) stopListening();
    };
  }, []);

  async function login() {
    setMessage("");

    const result = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (result.error) {
      setMessage(result.error.message);
      return;
    }

    setMessage("Logged in");
  }

  async function signUp() {
    setMessage("");

    const result = await supabase.auth.signUp({
      email,
      password,
    });

    if (result.error) {
      setMessage(result.error.message);
      return;
    }

    setMessage("Account created. Please log in or check your email.");
  }

  async function logout() {
    setMessage("");
    await supabase.auth.signOut();
  }

  if (isLoading) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <p className="muted-text">Loading...</p>
        </div>
      </div>
    );
  }

if (userEmail === null) {
  const isSignup = authMode === "signup";

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-badge">Pose Tracker</div>

        <h1 className="auth-title">
          {isSignup ? "Create account" : "Welcome back"}
        </h1>

        <p className="auth-subtitle">
          {isSignup
            ? "Create an account to save your training sessions and review them later."
            : "Sign in to record training sessions, save pose data, and review your archive."}
        </p>

        <div className="auth-form">
          <input
            className="auth-input"
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />

          <input
            className="auth-input"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isSignup ? "new-password" : "current-password"}
          />

          <button
            className="btn auth-main-button"
            onClick={isSignup ? signUp : login}
          >
            {isSignup ? "Create account" : "Login"}
          </button>

          <button
            className="btn btn-secondary"
            onClick={() => {
              setMessage("");
              setAuthMode(isSignup ? "login" : "signup");
            }}
          >
            {isSignup
              ? "Already have an account? Back to login"
              : "No account yet? Create one"}
          </button>

          {message && <div className="auth-message">{message}</div>}
        </div>
      </div>
    </div>
  );
}

  return (
    <div>
      <div className="user-bar">
        <span className="user-email">Logged in as {userEmail}</span>

        <button className="btn btn-secondary btn-small" onClick={logout}>
          Logout
        </button>

      </div>

      {children}
    </div>
  );
}