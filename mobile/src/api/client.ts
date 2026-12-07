
import axios from "axios";

const BASE_URL = process.env.EXPO_PUBLIC_API_URL;

console.log("[API] Base URL:", BASE_URL || "NOT CONFIGURED");

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request logging
api.interceptors.request.use(
  (config) => {
    console.log(
      `[API REQUEST] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`,
      {
        params: config.params,
        data: config.data,
      }
    );

    return config;
  },
  (error) => {
    console.error("[API REQUEST ERROR]", error);
    return Promise.reject(error);
  }
);

// Response logging
api.interceptors.response.use(
  (response) => {
    console.log(
      `[API SUCCESS] ${response.status} ${response.config.url}`,
      response.data
    );

    return response;
  },
  (error) => {
    if (axios.isAxiosError(error)) {
      console.error("[API RESPONSE ERROR]", {
        message: error.message,
        url: error.config?.url,
        baseURL: error.config?.baseURL,
        status: error.response?.status,
        response: error.response?.data,
      });
    } else {
      console.error("[API UNKNOWN ERROR]", error);
    }

    return Promise.reject(error);
  }
);
