import axios from 'axios';

// Ganti IP ini setiap kali IP Windows berubah (cek dengan ipconfig)
export const API_BASE_URL = 'http://10.146.130.111:3000';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

// Interceptor: otomatis tambah token ke setiap request
export const setAuthToken = (token: string | null) => {
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common['Authorization'];
  }
};
