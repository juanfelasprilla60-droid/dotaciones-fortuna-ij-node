import { Navigate, Route, Routes } from 'react-router-dom';

import ProtectedRoute from './components/ProtectedRoute';
import { ROUTE_ROLES } from './constants/roles';
import {
    Inicio, Login, Registro, RecuperarContrasena, RestablecerContrasena, GuestOnly
} from './pages/Public';
import { Catalogo, Carrito, MisPedidos, Pqrs, Cuenta } from './pages/Store';
import {
    Dashboard, Productos, Inventario, Proveedores, Ventas,
    PedidosAdmin, PqrsAdmin, Usuarios, Perfil
} from './pages/Admin';
import PanelEmpleado from './pages/Empleado';

function Guard({ path, children }) {
    return (
        <ProtectedRoute rolesPermitidos={ROUTE_ROLES[path]}>
            {children}
        </ProtectedRoute>
    );
}

export default function App() {
    return (
        <Routes>
            <Route path="/" element={<Inicio />} />
            <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
            <Route path="/registro" element={<GuestOnly><Registro /></GuestOnly>} />
            <Route path="/recuperar-contrasena" element={<GuestOnly><RecuperarContrasena /></GuestOnly>} />
            <Route path="/restablecer-contrasena" element={<GuestOnly><RestablecerContrasena /></GuestOnly>} />

            <Route path="/catalogo" element={<Guard path="/catalogo"><Catalogo /></Guard>} />
            <Route path="/carrito" element={<Guard path="/carrito"><Carrito /></Guard>} />
            <Route path="/pedidos" element={<Guard path="/pedidos"><MisPedidos /></Guard>} />
            <Route path="/pqrs" element={<Guard path="/pqrs"><Pqrs /></Guard>} />
            <Route path="/cuenta" element={<Guard path="/cuenta"><Cuenta /></Guard>} />

            <Route path="/admin" element={<Guard path="/admin"><Dashboard /></Guard>} />
            <Route path="/empleado" element={<Guard path="/empleado"><PanelEmpleado /></Guard>} />
            <Route path="/productos" element={<Guard path="/productos"><Productos /></Guard>} />
            <Route path="/inventario" element={<Guard path="/inventario"><Inventario /></Guard>} />
            <Route path="/proveedores" element={<Guard path="/proveedores"><Proveedores /></Guard>} />
            <Route path="/ventas" element={<Guard path="/ventas"><Ventas /></Guard>} />
            <Route path="/pedidos-admin" element={<Guard path="/pedidos-admin"><PedidosAdmin /></Guard>} />
            <Route path="/pqrs-admin" element={<Guard path="/pqrs-admin"><PqrsAdmin /></Guard>} />
            <Route path="/usuarios" element={<Guard path="/usuarios"><Usuarios /></Guard>} />
            <Route path="/perfil" element={<Guard path="/perfil"><Perfil /></Guard>} />

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}
