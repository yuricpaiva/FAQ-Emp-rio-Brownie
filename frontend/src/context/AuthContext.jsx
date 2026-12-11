import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { setUnauthorizedHandler } from "../services/api";

const AuthContext = createContext(null);
const AUTH_MESSAGE_KEY = "faq_auth_message";

function isSameUser(current, next) {
  if (!current || !next) return false;
  return (
    current.id === next.id
    && current.name === next.name
    && current.email === next.email
    && current.role === next.role
    && current.productionStoreId === next.productionStoreId
    && (current.photoUrl || "") === (next.photoUrl || "")
    && current.active === next.active
    && (current.productionStore?.id ?? null) === (next.productionStore?.id ?? null)
    && (current.productionStore?.displayName ?? null) === (next.productionStore?.displayName ?? null)
    && (current.productionStore?.active ?? null) === (next.productionStore?.active ?? null)
  );
}

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get("/auth/me", { skipAuthHandling: true });
      setUser((current) => (isSameUser(current, res.data) ? current : res.data));
      return res.data;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const endSession = useCallback((message = "Sua sessão expirou. Faça login novamente.") => {
    setUser(null);
    if (message) {
      sessionStorage.setItem(AUTH_MESSAGE_KEY, message);
    }
    if (window.location.pathname !== "/login") {
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    setUnauthorizedHandler(() => endSession());

    return () => setUnauthorizedHandler(null);
  }, [endSession]);

  useEffect(() => {
    if (!user?.id) return undefined;

    let cancelled = false;
    let validating = false;

    const validateSession = async () => {
      if (
        cancelled
        || validating
        || !navigator.onLine
        || document.visibilityState !== "visible"
      ) {
        return;
      }

      validating = true;
      try {
        const res = await api.get("/auth/me");
        if (!cancelled) {
          setUser((current) => (isSameUser(current, res.data) ? current : res.data));
        }
      } catch {
        // Falhas de rede não encerram a sessão. O interceptor trata apenas HTTP 401.
      } finally {
        validating = false;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") validateSession();
    };

    const intervalId = window.setInterval(validateSession, 60 * 1000);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("online", validateSession);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("online", validateSession);
    };
  }, [user?.id]);

  const login = async (email, password) => {
    const res = await api.post(
      "/auth/login",
      { email, password },
      { skipAuthHandling: true }
    );
    sessionStorage.removeItem(AUTH_MESSAGE_KEY);
    setUser(res.data);
    return res.data;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout", null, { skipAuthHandling: true });
    } finally {
      sessionStorage.removeItem(AUTH_MESSAGE_KEY);
      setUser(null);
    }
  };

  const consumeAuthMessage = useCallback(() => {
    const message = sessionStorage.getItem(AUTH_MESSAGE_KEY) || "";
    if (message) {
      sessionStorage.removeItem(AUTH_MESSAGE_KEY);
    }
    return message;
  }, []);

  const updateUser = (nextUser) => {
    setUser(nextUser);
  };

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      logout,
      refreshUser,
      updateUser,
      endSession,
      consumeAuthMessage,
      hasRole: (roles) => !!user && roles.includes(user.role)
    }),
    [user, loading, refreshUser, endSession, consumeAuthMessage]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth deve ser usado dentro de AuthProvider");
  }
  return context;
}
