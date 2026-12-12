import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { homeFor } from '../constants/roles';

function AuthShell({ title, subtitle, children, footer }) {
    return (
        <div className="auth-wrapper">
            <div className="auth-card">
                <span className="brand"><i className="bi bi-box-seam" /> Fortuna IJ</span>
                <h1>{title}</h1>
                <p className="subtitle">{subtitle}</p>
                {children}
                {footer}
            </div>
        </div>
    );
}

export function Inicio() {
    const { usuario } = useAuth();
    return (
        <div className="landing">
            <header className="landing-nav">
                <span className="brand"><i className="bi bi-box-seam" /> Fortuna IJ</span>
                <div className="d-flex gap-2">
                    {usuario
                        ? <Link className="btn btn-light btn-sm" to={homeFor(usuario.role)}>Ir a mi panel</Link>
                        : <>
                            <Link className="btn btn-outline-light btn-sm" to="/login">Ingresar</Link>
                            <Link className="btn btn-primary btn-sm" to="/registro">Crear cuenta</Link>
                        </>}
                </div>
            </header>
            <main className="landing-hero">
                <div>
                    <h1>Dotaciones y uniformes para tu empresa, sin complicaciones.</h1>
                    <p>
                        Catálogo, carrito, pedidos, inventario y PQRS en una sola plataforma.
                        Hecha para Fortuna IJ con Node.js, React y MySQL.
                    </p>
                    <div className="landing-actions">
                        <Link className="btn btn-primary btn-lg" to={usuario ? homeFor(usuario.role) : '/registro'}>
                            {usuario ? 'Continuar' : 'Comenzar ahora'}
                        </Link>
                        <Link className="btn btn-outline-light btn-lg" to="/catalogo">Ver catálogo</Link>
                    </div>
                    <div className="landing-features">
                        <div className="landing-feature">
                            <i className="bi bi-grid" />
                            <h3>Catálogo</h3>
                            <p>Explora productos terminados con disponibilidad en tiempo real.</p>
                        </div>
                        <div className="landing-feature">
                            <i className="bi bi-cart3" />
                            <h3>Carrito y pedidos</h3>
                            <p>Compra y sigue el estado de cada pedido paso a paso.</p>
                        </div>
                        <div className="landing-feature">
                            <i className="bi bi-boxes" />
                            <h3>Inventario</h3>
                            <p>Kardex, entradas, salidas y ajustes con trazabilidad.</p>
                        </div>
                        <div className="landing-feature">
                            <i className="bi bi-chat-left-text" />
                            <h3>PQRS</h3>
                            <p>Radica solicitudes de forma anónima o desde tu cuenta.</p>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}

export function Login() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [form, setForm] = useState({ email: '', password: '' });
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const submit = async (event) => {
        event.preventDefault();
        setError('');
        setBusy(true);
        try {
            const user = await login(form.email, form.password);
            navigate(homeFor(user.role), { replace: true });
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <AuthShell
            title="Iniciar sesión"
            subtitle="Accede con tu cuenta de Dotaciones Fortuna IJ."
            footer={<p className="auth-footer">¿No tienes cuenta? <Link to="/registro">Regístrate</Link></p>}
        >
            <form onSubmit={submit} className="d-grid gap-3">
                {error && <div className="alert alert-danger py-2 mb-0">{error}</div>}
                <div>
                    <label className="form-label" htmlFor="email">Correo</label>
                    <input id="email" type="email" className="form-control" required
                        value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div>
                    <label className="form-label" htmlFor="password">Contraseña</label>
                    <input id="password" type="password" className="form-control" required
                        value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                </div>
                <button className="btn btn-primary w-100" disabled={busy}>
                    {busy ? 'Ingresando...' : 'Ingresar'}
                </button>
                <div className="d-flex justify-content-between small">
                    <Link to="/recuperar-contrasena">Olvidé mi contraseña</Link>
                    <Link to="/">Volver al inicio</Link>
                </div>
            </form>
        </AuthShell>
    );
}

export function Registro() {
    const { register } = useAuth();
    const navigate = useNavigate();
    const [form, setForm] = useState({ name: '', lastName: '', email: '', password: '' });
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const submit = async (event) => {
        event.preventDefault();
        setError('');
        setBusy(true);
        try {
            const user = await register(form);
            navigate(homeFor(user.role), { replace: true });
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <AuthShell
            title="Crear cuenta"
            subtitle="Regístrate como cliente para comprar y hacer seguimiento."
            footer={<p className="auth-footer">¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p>}
        >
            <form onSubmit={submit} className="d-grid gap-3">
                {error && <div className="alert alert-danger py-2 mb-0">{error}</div>}
                <div className="row g-2">
                    <div className="col-sm-6">
                        <label className="form-label" htmlFor="name">Nombre</label>
                        <input id="name" className="form-control" required maxLength={80}
                            value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                    </div>
                    <div className="col-sm-6">
                        <label className="form-label" htmlFor="lastName">Apellido</label>
                        <input id="lastName" className="form-control" maxLength={80}
                            value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
                    </div>
                </div>
                <div>
                    <label className="form-label" htmlFor="email">Correo</label>
                    <input id="email" type="email" className="form-control" required
                        value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div>
                    <label className="form-label" htmlFor="password">Contraseña</label>
                    <input id="password" type="password" className="form-control" required minLength={8}
                        value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                    <div className="form-text">Mínimo 8 caracteres, con al menos una letra y un número.</div>
                </div>
                <button className="btn btn-primary w-100" disabled={busy}>
                    {busy ? 'Creando cuenta...' : 'Crear cuenta'}
                </button>
            </form>
        </AuthShell>
    );
}

export function RecuperarContrasena() {
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');
    const [resetToken, setResetToken] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const submit = async (event) => {
        event.preventDefault();
        setError('');
        setMessage('');
        setBusy(true);
        try {
            const response = await api.post('/auth/forgot-password', { email });
            setMessage(response.msg);
            if (response.resetToken) setResetToken(response.resetToken);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <AuthShell
            title="Recuperar contraseña"
            subtitle="Te enviaremos las instrucciones para restablecerla."
            footer={<p className="auth-footer"><Link to="/login">Volver al inicio de sesión</Link></p>}
        >
            <form onSubmit={submit} className="d-grid gap-3">
                {error && <div className="alert alert-danger py-2 mb-0">{error}</div>}
                {message && <div className="alert alert-info py-2 mb-0">{message}</div>}
                {resetToken && (
                    <div className="alert alert-warning py-2 mb-0">
                        <div className="small mb-1">Modo desarrollo: usa este token.</div>
                        <code className="d-block text-break small">{resetToken}</code>
                        <Link className="small" to={`/restablecer-contrasena?token=${resetToken}`}>Restablecer ahora</Link>
                    </div>
                )}
                <div>
                    <label className="form-label" htmlFor="email">Correo registrado</label>
                    <input id="email" type="email" className="form-control" required
                        value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <button className="btn btn-primary w-100" disabled={busy}>
                    {busy ? 'Enviando...' : 'Enviar instrucciones'}
                </button>
            </form>
        </AuthShell>
    );
}

export function RestablecerContrasena() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const [form, setForm] = useState({ token: params.get('token') || '', password: '', confirm: '' });
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    if (!params.get('token') && !form.token) {
        // Permite pegar el token manualmente.
    }

    const submit = async (event) => {
        event.preventDefault();
        setError('');
        if (form.password !== form.confirm) {
            setError('Las contraseñas no coinciden.');
            return;
        }
        setBusy(true);
        try {
            await api.post('/auth/reset-password', { token: form.token, password: form.password });
            navigate('/login', { replace: true });
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <AuthShell
            title="Restablecer contraseña"
            subtitle="Ingresa el token recibido y tu nueva contraseña."
            footer={<p className="auth-footer"><Link to="/login">Volver al inicio de sesión</Link></p>}
        >
            <form onSubmit={submit} className="d-grid gap-3">
                {error && <div className="alert alert-danger py-2 mb-0">{error}</div>}
                <div>
                    <label className="form-label" htmlFor="token">Token</label>
                    <input id="token" className="form-control" required
                        value={form.token} onChange={(e) => setForm({ ...form, token: e.target.value })} />
                </div>
                <div>
                    <label className="form-label" htmlFor="password">Nueva contraseña</label>
                    <input id="password" type="password" className="form-control" required minLength={8}
                        value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                </div>
                <div>
                    <label className="form-label" htmlFor="confirm">Confirmar contraseña</label>
                    <input id="confirm" type="password" className="form-control" required minLength={8}
                        value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
                </div>
                <button className="btn btn-primary w-100" disabled={busy}>
                    {busy ? 'Guardando...' : 'Restablecer contraseña'}
                </button>
            </form>
        </AuthShell>
    );
}

export function GuestOnly({ children }) {
    const { usuario, cargando } = useAuth();
    if (cargando) return null;
    return usuario ? <Navigate to={homeFor(usuario.role)} replace /> : children;
}
