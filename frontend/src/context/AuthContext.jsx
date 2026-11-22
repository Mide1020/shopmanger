import { createContext, useState, useEffect } from "react";
import api from "../api/client";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const verifyUser = async () => {
      const storedToken = localStorage.getItem("token");
      if (!storedToken) {
        if (isMounted) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      try {
        const res = await api.get("/me/profile");
        if (!isMounted) return;

        if (res.data.role !== "admin") {
          localStorage.removeItem("token");
          setToken(null);
          setUser(null);
        } else {
          setUser(res.data);
          setToken(storedToken);
        }
      } catch (err) {
        console.error("Auth verification failed", err);
        if (isMounted) {
          localStorage.removeItem("token");
          setToken(null);
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    verifyUser();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (email, password) => {
    const res = await api.post("/auth/login", {
      email: email.trim().toLowerCase(),
      password,
    });
    const newToken = res.data.access_token;
    localStorage.setItem("token", newToken);
    setToken(newToken);

    const profileRes = await api.get("/me/profile");
    if (profileRes.data.role !== "admin") {
      localStorage.removeItem("token");
      setToken(null);
      setUser(null);
      throw new Error("This dashboard is for admins only.");
    }

    setUser(profileRes.data);
    return profileRes.data;
  };

  const logout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!token && !!user,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
