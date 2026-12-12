import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { STAFF, ROLE_LABELS, canVisit } from '../constants/roles';

const STAFF_LINKS = [
    ['/admin', 'Administración', 'grid-1x2'],
    ['/empleado', 'Panel de trabajo', 'speedometer2'],
    ['/productos', 'Productos', 'box-seam'],
    ['/inventario', 'Inventario', 'boxes'],
    ['/proveedores', 'Proveedores', 'truck'],
    ['/ventas', 'Ventas', 'graph-up'],
    ['/pedidos-admin', 'Pedidos', 'bag-check'],
    ['/pqrs-admin', 'PQRS', 'chat-left-text'],
    ['/usuarios', 'Usuarios', 'people'],
    ['/perfil', 'Mi perfil', 'person-circle']
];

const CLIENT_LINKS = [
    ['/catalogo', 'Catálogo', 'grid'],
    ['/carrito', 'Carrito', 'cart3'],
    ['/pedidos', 'Mis pedidos', 'bag-check'],
    ['/pqrs', 'Mis PQRS', 'chat-left-text'],
    ['/cuenta', 'Mi cuenta', 'person-circle']
];

function LogoutButton() {
    const { logout } = useAuth();
    const navigate = useNavigate();
    return (
        <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() => { logout(); navigate('/login', { replace: true }); }}
        >
            <i className="bi bi-box-arrow-right" /> Salir
        </button>
    );
}

function StaffLayout({ title, subtitle, children }) {
    const { usuario } = useAuth();

    return (
        <div className="app-shell">
            <aside className="sidebar">
                <Link to="/" className="brand">
                    <i className="bi bi-box-seam" />
                    <span>Fortuna IJ</span>
                </Link>
                <nav className="sidebar-nav">
                    {STAFF_LINKS.filter(([path]) => canVisit(usuario.role, path)).map(([path, label, icon]) => (
                        <NavLink
                            key={path}
                            to={path}
                            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
                        >
                            <i className={`bi bi-${icon}`} />
                            <span>{label}</span>
                        </NavLink>
                    ))}
                </nav>
            </aside>
            <div className="app-main">
                <header className="topbar">
                    <div className="topbar-user">
                        <span className="user-role">{ROLE_LABELS[usuario.role]}</span>
                        <strong>{usuario.name} {usuario.lastName || ''}</strong>
                    </div>
                    <LogoutButton />
                </header>
                <main className="content">
                    <div className="page-heading">
                        <h1>{title}</h1>
                        {subtitle && <p>{subtitle}</p>}
                    </div>
                    {children}
                </main>
            </div>
        </div>
    );
}

function ClientLayout({ title, subtitle, children }) {
    const { usuario } = useAuth();

    return (
        <div className="client-shell">
            <header className="client-nav">
                <Link to="/catalogo" className="brand">
                    <i className="bi bi-box-seam" />
                    <span>Fortuna IJ</span>
                </Link>
                <nav className="client-links">
                    {CLIENT_LINKS.map(([path, label]) => (
                        <NavLink
                            key={path}
                            to={path}
                            className={({ isActive }) => `client-link${isActive ? ' active' : ''}`}
                        >
                            {label}
                        </NavLink>
                    ))}
                </nav>
                <div className="client-actions">
                    <span className="client-user"><i className="bi bi-person-circle" /> {usuario.name}</span>
                    <LogoutButton />
                </div>
            </header>
            <main className="client-content">
                <div className="page-heading">
                    <h1>{title}</h1>
                    {subtitle && <p>{subtitle}</p>}
                </div>
                {children}
            </main>
            <footer className="client-footer">
                Dotaciones Fortuna IJ · {new Date().getFullYear()}
            </footer>
        </div>
    );
}

export default function Layout(props) {
    const { usuario } = useAuth();
    return STAFF.includes(usuario.role)
        ? <StaffLayout {...props} />
        : <ClientLayout {...props} />;
}
