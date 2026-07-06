import { api } from "../lib/axios";

export function uploadPhoto(file: File) {
  const formData = new FormData();
  formData.append("photo", file);
  return api
    .post<{ url: string }>("/api/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" }
    })
    .then((response) => response.data.url);
}
