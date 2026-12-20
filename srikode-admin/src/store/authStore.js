import { create } from "zustand";
import axiosInstance from "../api/axiosInstance.js";

const useAuthStore = create((set) => ({
  user: JSON.parse(localStorage.getItem("srikode_user")) || null,
  token: localStorage.getItem("srikode_token") || null,
  isAuthenticated: !!localStorage.getItem("srikode_token"),
  loading: false,
  error: null,
  // Set after a correct password when two-step login is on (valid 5 minutes)
  challenge: null,

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const response = await axiosInstance.post("/auth/login", { email, password });

      if (response.data.twoFactorRequired) {
        set({ challenge: response.data.challenge, loading: false, error: null });
        return { success: false, twoFactor: true };
      }

      const { token, user } = response.data;

      localStorage.setItem("srikode_token", token);
      localStorage.setItem("srikode_user", JSON.stringify(user));

      set({
        token,
        user,
        isAuthenticated: true,
        loading: false,
        error: null,
      });

      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || "Login failed. Please try again.";
      set({ loading: false, error: message });
      return { success: false, message };
    }
  },

  verifyTwoFactor: async (code) => {
    set({ loading: true, error: null });
    try {
      const { challenge } = useAuthStore.getState();
      const response = await axiosInstance.post("/auth/login/2fa", { challenge, code });
      const { token, user } = response.data;
      localStorage.setItem("srikode_token", token);
      localStorage.setItem("srikode_user", JSON.stringify(user));
      set({ token, user, isAuthenticated: true, loading: false, error: null, challenge: null });
      return { success: true };
    } catch (error) {
      const data = error.response?.data || {};
      set({ loading: false, error: data.message || "Couldn't check the code. Please try again.", ...(data.restart ? { challenge: null } : {}) });
      return { success: false };
    }
  },

  cancelTwoFactor: () => set({ challenge: null, error: null }),

  logout: () => {
    localStorage.removeItem("srikode_token");
    localStorage.removeItem("srikode_user");
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      error: null,
    });
  },

  clearError: () => set({ error: null }),

  checkAuth: () => {
    const token = localStorage.getItem("srikode_token");
    const user = JSON.parse(localStorage.getItem("srikode_user"));
    
    if (token && user) {
      set({ token, user, isAuthenticated: true });
    } else {
      set({ token: null, user: null, isAuthenticated: false });
    }
  }
}));

export default useAuthStore;
