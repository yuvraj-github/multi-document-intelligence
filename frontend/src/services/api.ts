const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:5000"
).replace(/\/+$/, "");

export const API_ENDPOINTS = {
  documentUpload: `${API_BASE_URL}/api/documents/upload`,
  documentAnalysis: `${API_BASE_URL}/api/documents/analyze`
};
