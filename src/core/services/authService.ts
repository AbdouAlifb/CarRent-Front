// src/core/services/authService.ts
// This AuthService class provides methods for user authentication, including registration, login, 
// password recovery, and session management. It uses axios for making HTTP requests to a backend API 
// for handling authentication-related operations. The service stores the JWT token and user information 
// in local storage to manage the user's session. Methods include:
// - register: Registers a new client and stores the session.
// - login: Authenticates an existing client and stores the session.
// - forgotPassword: Sends a password reset request for the specified email.
// - resetPassword: Resets the password using a client ID, token, and new password.
// - logout: Logs out the client by clearing the session.
// - setSession: Manages the JWT token in local storage and axios headers.
// - setUser: Stores the client information in local storage.
// - getUser: Retrieves the stored client information.
// - removeUser: Removes the stored client information from local storage.
import axios from 'axios';
import BASE_URL from '../../config';
import localStorageService from './localStorageService';
import axiosInstance from './axiosInstance';

interface Client {
  clientId: string;
  clientname: string;
  email: string;
  // Add other client properties as needed
}

class AuthServiceClass {
  async register(clientname: string, email: string, password: string, marketingConsent = true) {
    try {
      const response = await axios.post(`${BASE_URL}/api/client/auth/register`, { clientname, email, password, marketingConsent });
      const { token, client } = response.data;

      this.setSession(token);
      this.setUser(client);

      return { token, client };
    } catch (error: any) {
      // Preserve the server's status + error code so the UI can show a precise, guiding
      // message (e.g. EMAIL_EXISTS) instead of a raw string.
      const e: any = new Error(error?.response?.data?.message || 'Error registering');
      e.response = error?.response;
      e.status = error?.response?.status;
      e.code = error?.response?.data?.code;
      throw e;
    }
  }

  async login(email: string, password: string) {
    try {
      const response = await axios.post(`${BASE_URL}/api/client/auth/login`, { email, password });
      const { token, client, message } = response.data;

      this.setSession(token);
      this.setUser(client);

      return { token, client, message };
    } catch (error: any) {
      const e: any = new Error(error?.response?.data?.message || 'Error logging in');
      e.response = error?.response;
      e.status = error?.response?.status;
      e.code = error?.response?.data?.code;
      throw e;
    }
  }

  async forgotPassword(email: string) {
    try {
      const response = await axios.post(`${BASE_URL}/api/client/auth/forgot-password`, { email });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Error requesting password reset');
    }
  }

  async resetPassword(clientId: string, token: string, password: string) {
    try {
      const response = await axios.post(`${BASE_URL}/api/client/auth/reset-password`, {
        clientId,
        token,
          password
          
         });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Error resetting password');
    }
  }

  logout() {
    this.setSession(null);
    this.removeUser();
  }

  setSession(token: string | null) {
    if (token) {
      localStorage.setItem('jwt_token', token);
      axiosInstance.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      localStorage.removeItem('jwt_token');
      delete axiosInstance.defaults.headers.common['Authorization'];
    }
  }
storeUser(client: any) {
  this.setUser(client);                     // writes 'auth_client'
  localStorage.removeItem('client');        // cleanup legacy key
}
  setUser(client: Client) {
    localStorageService.setItem('auth_client', client);
  }

  getUser(): Client | null {
    const client = localStorageService.getItem<Client>('auth_client');
    console.log('Retrieved user:', client);
    return client;
  }

  removeUser() {
    localStorageService.removeItem('auth_client');
  }
}

const AuthService = new AuthServiceClass();
export default AuthService;
