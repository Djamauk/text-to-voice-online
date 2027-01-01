import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { authClient, api } from "@/lib/api";
import { useSessionTimeout } from "@/hooks/useSessionTimeout";

interface User {
  id: string;
  email: string;
  emailVerified: boolean;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  /** True once the site can send email, so sign-ups must confirm their address. */
  emailEnabled: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const toError = (error: { message?: string } | null) => (error ? new Error(error.message ?? "Please try again.") : null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const { data, isPending } = authClient.useSession();
  const [emailEnabled, setEmailEnabled] = useState(false);
  const user = ((data as { user?: User } | null)?.user ?? null) as User | null;

  useEffect(() => {
    api("/config").then((c) => setEmailEnabled(c.emailEnabled)).catch(() => {});
  }, []);

  // Enable session timeout when user is logged in
  useSessionTimeout(!!user);

  const signIn = async (email: string, password: string) => {
    const { error } = await authClient.signIn.email({ email, password });
    return { error: toError(error) };
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await authClient.signUp.email({ email, password, name: email.split("@")[0], callbackURL: "/" });
    return { error: toError(error) };
  };

  const signOut = async () => {
    await authClient.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, loading: isPending, emailEnabled, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
