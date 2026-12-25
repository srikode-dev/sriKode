import { create } from "zustand";
import axiosInstance from "../api/axiosInstance.js";
import { toast } from "sonner";

// Text saved before the API stopped encoding "&" and quotes comes back as "&amp;" etc.: show the characters
const ENTITIES = { "&amp;": "&", "&quot;": '"', "&#x27;": "'", "&#39;": "'", "&#x2F;": "/" };
const plainText = (v) => {
  if (typeof v === "string") return v.replace(/&(amp|quot|#x27|#39|#x2F);/g, (m) => ENTITIES[m]);
  if (Array.isArray(v)) return v.map(plainText);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plainText(x)]));
  return v;
};

const useCmsStore = create((set) => ({
  config: null,
  liveStats: null,
  loading: false,
  saving: false,
  error: null,

  fetchConfig: async () => {
    set({ loading: true, error: null });
    try {
      const response = await axiosInstance.get("/cms");
      response.data.config = plainText(response.data.config);
      set({ 
        config: response.data.config, 
        liveStats: response.data.liveStats || null,
        loading: false 
      });
      return { success: true, config: response.data.config, liveStats: response.data.liveStats };
    } catch (error) {
      const message = error.response?.data?.message || "Failed to load CMS configuration.";
      set({ error: message, loading: false });
      return { success: false, message };
    }
  },

  updateConfig: async (updatedPayload) => {
    set({ saving: true });
    try {
      const response = await axiosInstance.put("/cms", updatedPayload);
      set({ 
        config: plainText(response.data.config), 
        liveStats: response.data.liveStats || null,
        saving: false 
      });
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || "Failed to save CMS configuration.";
      set({ saving: false });
      toast.error(message);
      return { success: false, message };
    }
  },
}));

export default useCmsStore;
