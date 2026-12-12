import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { homeFor } from '../constants/roles';
import { Spinner } from './ui';

export default function ProtectedRoute({ rolesPermitidos, children }) {
    const { usuario, cargando } = useAuth();

    if (cargando) {
        return <div className="center-screen"><Spinner label="Verificando sesión..." /></div>;
    }
    if (!usuario) {
        return <Navigate to="/login" replace />;
    }
    if (Array.isArray(rolesPermitidos) && rolesPermitidos.length > 0
        && !rolesPermitidos.includes(usuario.role)) {
        return <Navigate to={homeFor(usuario.role)} replace />;
    }
    return children;
}
