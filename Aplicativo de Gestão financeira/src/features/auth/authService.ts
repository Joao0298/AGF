import axios from 'axios';
import { LoginCredentials, RegisterCredentials, User } from './types';

const API_URL = '/api/auth';

// Session JWT is stored only in an HttpOnly cookie. JavaScript reads only
// the separate CSRF token and echoes it on state-changing requests.
axios.defaults.withCredentials = true;
axios.interceptors.request.use((config) => {
  const csrfCookie = document.cookie
    .split('; ')
    .find((cookie) => cookie.startsWith('agf_csrf='));
  if (csrfCookie && ['post', 'put', 'patch', 'delete'].includes((config.method || 'get').toLowerCase())) {
    config.headers.set('X-CSRF-Token', decodeURIComponent(csrfCookie.substring('agf_csrf='.length)));
  }
  return config;
});

export const login = async (credentials: LoginCredentials): Promise<User> => {
  const response = await axios.post<User>(`${API_URL}/login`, credentials);
  return response.data;
};

export const register = async (userData: RegisterCredentials): Promise<User> => {
  const response = await axios.post<User>(`${API_URL}/register`, userData);
  return response.data;
};

export const logout = async (): Promise<void> => {
  await axios.post(`${API_URL}/logout`);
};

export const getCurrentUser = async (): Promise<User> => {
  const response = await axios.get<User>(`${API_URL}/me`);
  return response.data;
};
