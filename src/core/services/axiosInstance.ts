// src/core/services/axiosInstance.ts
import axios from 'axios';
import BASE_URL from '../../config';
import AuthService from './authService'; // Ensure correct path
import { getStoredToken } from '../utils/jwt';
import { isAuthEndpoint, redirectToLogin } from './sessionExpiry';

const axiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add the token to headers
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('jwt_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle errors globally
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // A 401 only means "your session died" when we actually sent a session. Two
      // cases are deliberately excluded:
      //   - no stored token → an anonymous visitor hitting a protected endpoint;
      //     wiping storage and bouncing them to login is noise, not recovery.
      //   - auth endpoints → a 401 there is "wrong credentials", and reloading the
      //     page would destroy the form the user is typing into.
      const config = error.config || {};
      const url = `${config.baseURL || ''}${config.url || ''}`;
      if (getStoredToken() && !isAuthEndpoint(url)) {
        AuthService.logout();
        redirectToLogin();
      }
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
