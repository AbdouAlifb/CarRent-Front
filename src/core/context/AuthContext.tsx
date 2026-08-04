// src/core/context/AuthContext.tsx
// This file defines an AuthContext for managing user authentication state in a React application.
// It provides methods for logging in, registering, and logging out users, along with storing 
// the authenticated client's information. The AuthProvider component initializes the authentication 
// state based on stored data and provides the authentication context to its children. 
// A custom hook, `useAuth`, is also exported for easy access to the authentication context 
import React, { createContext, useState, useEffect, ReactNode, useContext } from 'react';
import AuthService from '../services/authService'; // Adjust the import path if necessary
import axios from 'axios';
import BASE_URL from '../../config';
import { getStoredToken, isTokenExpired } from '../utils/jwt';

interface Client {
  clientId: string;
  /** Même valeur que `clientId` — voir `mergeClient`. Les deux coexistent dans le front. */
  _id?: string;
  clientname: string;
  email: string;
  createdAt: string;
  // Add other client properties as needed
  dateOfBirth?: string;
  phoneNumber?: string;
  profilePicture?: string;
  partnerStatus?: string;
  agency?: string;
  marketingConsent?: boolean | null;
}

interface AuthContextProps {
  isAuthenticated: boolean;
  client: Client | null;
  login: (email: string, password: string) => Promise<void>;
  register: (clientname: string, email: string, password: string, marketingConsent?: boolean) => Promise<void>;
  logout: () => void;
  loginWithGoogle: (credential: string) => Promise<void>; 
  updateClient: (updatedClient: Client) => void;
  refreshClientData: () => Promise<void>;
}



// Provide default implementations that throw errors
export const AuthContext = createContext<AuthContextProps>({
  isAuthenticated: false,
  client: null,
  login: async () => {
    throw new Error("AuthContext: `login` method not implemented.");
  },
  loginWithGoogle: async () => {
    throw new Error('AuthContext: `loginWithGoogle` not implemented');
  },
  register: async () => {
    throw new Error("AuthContext: `register` method not implemented.");
  },
  logout: () => {
    throw new Error("AuthContext: `logout` method not implemented.");
  },
    updateClient: () => {
    throw new Error("AuthContext: `updateClient` method not implemented.");
  },
  refreshClientData: async () => {
    throw new Error("AuthContext: `refreshClientData` method not implemented.");
  },
});

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [client, setClient] = useState<Client | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);

  useEffect(() => {
    const storedClient = AuthService.getUser();
    const token = getStoredToken();

    // A stored token is not the same thing as a live session. Tokens carry a hard
    // `exp` (365 days for clients) and the app used to trust their mere presence —
    // so a user with a dead token booted fully "logged in" (name in the header,
    // profile menu) and only found out when a call 401'd. Check `exp` up front and
    // drop the session, so the UI tells the truth from the first paint.
    if (storedClient && token && !isTokenExpired(token)) {
      setClient(storedClient);
      setIsAuthenticated(true);
      AuthService.setSession(token); // Ensure axiosInstance has the token set
      return;
    }

    if (token || storedClient) {
      // Expired or half-written session: clear it. No redirect — the visitor may be
      // on a public page, and they simply continue as a guest.
      AuthService.logout();
    }
  }, []);
  const login = async (email: string, password: string) => {
    const data = await AuthService.login(email, password);
    setClient(data.client);
    setIsAuthenticated(true);
  };
  

  const register = async (clientname: string, email: string, password: string , marketingConsent = true ) => {

      const data = await AuthService.register(clientname, email, password, marketingConsent);
      setClient(data.client);
      setIsAuthenticated(true);
   
  };
const loginWithGoogle = async (credential: string) => {
  const res = await axios.post( 
    `${BASE_URL}/api/client/auth/google`,         // NOTE: matches your Express mount
    { credential },
    { withCredentials: true }
  );

  console.log("data from google login: ", res.data);

  const { token, client } = res.data;

  /* Persist like email / pwd */
  AuthService.setSession(token);       // sets default Axios header + jwt_token
  AuthService.storeUser(client);       // NEW  ←─────────────

  setClient(client);
  setIsAuthenticated(true);
};

/**
 * Fusionne au lieu de remplacer. La session est écrite par plusieurs sources qui ne renvoient
 * PAS la même forme : /login expose `clientId`, un document Mongo expose `_id`, et Google ne
 * renvoie que quatre champs. Remplacer la session par la dernière réponse reçue faisait
 * disparaître des clés (`clientId` après une simple sauvegarde de profil), ce qui cassait
 * l'historique des réservations jusqu'à la reconnexion. On fusionne, et on garantit que les
 * deux clés d'identité sont toujours présentes.
 */
const mergeClient = (previous: Client | null, incoming: any): Client => {
  const merged: any = { ...(previous || {}), ...(incoming || {}) };
  const id = incoming?.clientId || incoming?._id || previous?.clientId || (previous as any)?._id;
  if (id) {
    merged.clientId = id;
    merged._id = id;
  }
  return merged as Client;
};

const updateClient = (updatedClient: Client) => {
    setClient((prev) => {
      const merged = mergeClient(prev, updatedClient);
      AuthService.storeUser(merged);
      return merged;
    });
  };

/**
 * Recharge le profil depuis /me — la seule source de vérité. La page profil s'affichait
 * jusqu'ici à partir de la copie localStorage écrite à la connexion : une photo ou un
 * téléphone modifié ailleurs (ou une connexion Google, dont la réponse ne contient ni
 * téléphone ni date de naissance) n'apparaissait jamais.
 *
 * L'ancienne implémentation appelait `/api/client/auth/:id`, dont la projection omettait ces
 * mêmes champs : les rafraîchir effaçait la photo. Elle n'était appelée nulle part, ce qui
 * est la seule raison pour laquelle le bug n'était pas visible.
 *
 * N'échoue jamais bruyamment : en cas d'erreur réseau on garde la session en place.
 */
const refreshClientData = async () => {
  try {
    const token = localStorage.getItem('jwt_token');
    if (!token) return;

    const { data } = await axios.get(`${BASE_URL}/api/client/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    setClient((prev) => {
      const merged = mergeClient(prev, data);
      AuthService.storeUser(merged);
      return merged;
    });
  } catch (error) {
    console.error('Error refreshing client data:', error);
  }
};

  const logout = () => {
    AuthService.logout();
    setClient(null);
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        client,
        login,
        loginWithGoogle,
        register,
        logout,
        updateClient,
        refreshClientData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook to use the AuthContext
export const useAuth = () => {
  return useContext(AuthContext);
};
