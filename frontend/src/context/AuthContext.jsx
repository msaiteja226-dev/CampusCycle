import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { apiRequest, getStoredToken, setStoredToken } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const res = await apiRequest("/api/users/me");
      setUser(res.data.user);
      return res.data.user;
    } catch {
      setStoredToken("");
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const res = await apiRequest("/api/auth/login", {
      method: "POST",
      body: { email, password },
      token: "",
    });
    setStoredToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await apiRequest("/api/auth/register", {
      method: "POST",
      body: payload,
      token: "",
    });
    if (res.data?.token) {
      setStoredToken(res.data.token);
      setUser(res.data.user);
    }
    return res;
  };

  const logout = () => {
    setStoredToken("");
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, setUser, loading, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
