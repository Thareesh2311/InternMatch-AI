
import axios from "axios";

const configuredUrl =
  import.meta.env.VITE_API_URL?.trim();

const baseURL =
  configuredUrl ||
  (
    import.meta.env.DEV
      ? "http://localhost:5000/api"
      : "/api"
  );

const api = axios.create({
  baseURL
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(
    "internmatch_token"
  );

  if (token) {
    config.headers.Authorization =
      `Bearer ${token}`;
  }

  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }

  return config;
});

export default api;
