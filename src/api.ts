// src/api.ts
import axios from "axios";

const API_BASE = (import.meta && (import.meta.env && import.meta.env.VITE_API_URL)) || "http://localhost:4000/api";

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    "Content-Type": "application/json"
  }
});

// attach token from localStorage
api.interceptors.request.use(cfg => {
  const token = localStorage.getItem("sm_token");
  if (token) cfg.headers = { ...cfg.headers, Authorization: `Bearer ${token}` };
  return cfg;
});

export async function registerUser(phone: string, password: string, name?: string) {
  const resp = await api.post("/auth/register", { phone, password, name });
  return resp.data;
}

export async function loginUser(phone: string, password: string) {
  const resp = await api.post("/auth/login", { phone, password });
  const { token, user } = resp.data;
  if (token) localStorage.setItem("sm_token", token);
  return resp.data;
}

export function logoutClient() {
  localStorage.removeItem("sm_token");
}

export async function fetchMedicines() {
  const resp = await api.get("/medicines");
  return resp.data;
}

export async function createMedicine(payload: any) {
  const resp = await api.post("/medicines", payload);
  return resp.data;
}

export async function fetchLogs() {
  const resp = await api.get("/logs");
  return resp.data;
}

export async function createLog(medicineId: string, status: "taken" | "missed", timestamp?: string) {
  const resp = await api.post("/logs", { medicineId, status, timestamp });
  return resp.data;
}

export async function notifyServer(to: string, message: string, imageUrl?: string) {
  const resp = await api.post("/notify", { to, message, imageUrl });
  return resp.data;
}

export function isLoggedIn() {
  return !!localStorage.getItem("sm_token");
}

export default api;
