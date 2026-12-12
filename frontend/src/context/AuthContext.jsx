import { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, saveToken, clearToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [usuario, setUsuario] = useState(null);
    const [cargando, setCargando] = useState(true);

    useEffect(() => {
        let active = true;
        const token = getToken();

        if (!token) {
            setCargando(false);
            return () => { active = false; };
        }

        api.get('/auth/renew-token')
            .then((response) => {
                if (!active) return;
                saveToken(response.token);
                setUsuario(response.data);
            })
            .catch(() => {
                if (active) clearToken();
            })
            .finally(() => {
                if (active) setCargando(false);
            });

        return () => { active = false; };
    }, []);

    useEffect(() => {
        const expired = () => {
            clearToken();
            setUsuario(null);
        };
        window.addEventListener('fortuna-session-expired', expired);
        return () => window.removeEventListener('fortuna-session-expired', expired);
    }, []);

    const login = async (email, password) => {
        const response = await api.post('/auth/login', { email, password });
        saveToken(response.token);
        setUsuario(response.data);
        return response.data;
    };

    const register = async (payload) => {
        const response = await api.post('/auth/register', payload);
        saveToken(response.token);
        setUsuario(response.data);
        return response.data;
    };

    const logout = () => {
        clearToken();
        setUsuario(null);
    };

    const updateUser = (user) => setUsuario(user);

    return (
        <AuthContext.Provider value={{ usuario, cargando, login, register, logout, updateUser }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
