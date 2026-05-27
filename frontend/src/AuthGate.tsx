import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [message, setMessage] = useState<string>("");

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
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-badge">Pose Tracker</div>

          <h1 className="auth-title">Welcome back</h1>

          <p className="auth-subtitle">
            Sign in to record training sessions, save pose data, and review your
            archive.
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
              autoComplete="current-password"
            />

            <button className="btn auth-main-button" onClick={login}>
              Login
            </button>

            <button className="btn btn-secondary" onClick={signUp}>
              Create account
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