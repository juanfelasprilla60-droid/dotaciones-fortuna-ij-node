import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import Layout from '../components/Layout';
import ProfileForm from '../components/ProfileForm';
import {
    ErrorAlert, EmptyState, Spinner, StatusBadge, confirmAction,
    formatDate, money, toast, useLoad
} from '../components/ui';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

const PQRS_TYPES = [
    ['peticion', 'Petición'],
    ['queja', 'Queja'],
    ['reclamo', 'Reclamo'],
    ['sugerencia', 'Sugerencia']
];

const TYPE_LABELS = Object.fromEntries(PQRS_TYPES);

function ProductImage({ product }) {
    const [failed, setFailed] = useState(false);
    const src = product?.image;
    if (!src || failed) {
        return (
            <div className="product-photo">
                <i className="bi bi-image" />
            </div>
        );
    }
    return (
        <div className="product-photo">
            <img src={src} alt={product.name} onError={() => setFailed(true)} />
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Catálogo                                                            */
/* ------------------------------------------------------------------ */
export function Catalogo() {
    const [search, setSearch] = useState('');
    const [applied, setApplied] = useState('');
    const [adding, setAdding] = useState(null);

    const { data, error, loading, reload } = useLoad(() => {
        const params = new URLSearchParams({ limit: '24' });
        if (applied) params.set('search', applied);
        return api.get(`/products?${params.toString()}`);
    }, [applied]);

    const products = data?.items ?? [];

    const addToCart = async (product) => {
        setAdding(product.id);
        try {
            await api.post('/cart/items', { productId: product.id, quantity: 1 });
            toast('success', `${product.name} agregado al carrito.`);
        } catch (err) {
            toast('error', err.message);
        } finally {
            setAdding(null);
        }
    };

    return (
        <Layout title="Catálogo" subtitle="Uniformes y dotaciones disponibles para tu empresa.">
            <div className="toolbar">
                <input
                    className="form-control"
                    placeholder="Buscar por nombre, código, color..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') setApplied(search.trim()); }}
                />
                <button className="btn btn-primary" type="button" onClick={() => setApplied(search.trim())}>
                    <i className="bi bi-search" /> Buscar
                </button>
                {applied && (
                    <button className="btn btn-outline-secondary" type="button"
                        onClick={() => { setSearch(''); setApplied(''); }}>
                        Limpiar
                    </button>
                )}
                <button className="btn btn-outline-secondary ms-auto" type="button" onClick={reload}>
                    <i className="bi bi-arrow-clockwise" /> Actualizar
                </button>
            </div>

            <ErrorAlert error={error} />

            {loading && <Spinner label="Cargando catálogo..." />}

            {!loading && !error && products.length === 0 && (
                <EmptyState icon="search" title="No encontramos productos">
                    Prueba con otro término de búsqueda.
                </EmptyState>
            )}

            {!loading && products.length > 0 && (
                <div className="product-grid">
                    {products.map((product) => (
                        <article className="product-card" key={product.id}>
                            <ProductImage product={product} />
                            <div className="product-body">
                                <span className="product-kicker">{product.category}</span>
                                <h3>{product.name}</h3>
                                <p className="text-muted small mb-1">{product.description}</p>
                                <span className="product-stock">
                                    {[product.material, product.color, product.size].filter(Boolean).join(' · ')}
                                </span>
                                <span className="product-stock">
                                    <i className="bi bi-box-seam" /> Disponibles: {product.stock}
                                </span>
                                <div className="d-flex align-items-center justify-content-between mt-2">
                                    <span className="product-price">{money(product.salePrice)}</span>
                                    <button
                                        className="btn btn-primary btn-sm"
                                        type="button"
                                        disabled={product.stock <= 0 || adding === product.id}
                                        onClick={() => addToCart(product)}
                                    >
                                        {adding === product.id
                                            ? 'Agregando...'
                                            : <><i className="bi bi-cart-plus" /> Agregar</>}
                                    </button>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </Layout>
    );
}

/* ------------------------------------------------------------------ */
/* Carrito                                                             */
/* ------------------------------------------------------------------ */
export function Carrito() {
    const { usuario } = useAuth();
    const navigate = useNavigate();

    const { data, error, loading, reload } = useLoad(() => api.get('/cart').then((r) => r.data), []);
    const [busyId, setBusyId] = useState(null);
    const [showCheckout, setShowCheckout] = useState(false);
    const [placing, setPlacing] = useState(false);
    const [checkoutError, setCheckoutError] = useState('');
    const [notes, setNotes] = useState('');
    const [shipping, setShipping] = useState({
        receiverName: usuario?.name || '',
        phone: usuario?.phone || '',
        address: '',
        city: '',
        department: '',
        details: ''
    });

    const items = data?.items ?? [];
    const total = data?.total ?? 0;

    const updateQuantity = async (item, quantity) => {
        if (quantity < 1) return;
        setBusyId(item.productId);
        try {
            await api.patch(`/cart/items/${item.productId}`, { quantity });
            reload();
        } catch (err) {
            toast('error', err.message);
        } finally {
            setBusyId(null);
        }
    };

    const removeItem = async (item) => {
        setBusyId(item.productId);
        try {
            await api.delete(`/cart/items/${item.productId}`);
            reload();
        } catch (err) {
            toast('error', err.message);
        } finally {
            setBusyId(null);
        }
    };

    const clearCart = async () => {
        if (!(await confirmAction('Vaciar carrito', 'Se eliminarán todos los productos.'))) return;
        try {
            await api.delete('/cart');
            reload();
        } catch (err) {
            toast('error', err.message);
        }
    };

    const placeOrder = async (event) => {
        event.preventDefault();
        setCheckoutError('');
        setPlacing(true);
        try {
            const response = await api.post('/orders', { shippingAddress: shipping, notes });
            toast('success', `Pedido ${response.data.code} creado correctamente.`);
            navigate('/pedidos', { replace: true });
        } catch (err) {
            setCheckoutError(err.message);
        } finally {
            setPlacing(false);
        }
    };

    const allAvailable = items.length > 0 && items.every((item) => item.available);

    return (
        <Layout title="Carrito" subtitle="Revisa tus productos antes de confirmar el pedido.">
            <ErrorAlert error={error} />
            {loading && <Spinner label="Cargando carrito..." />}

            {!loading && !error && items.length === 0 && (
                <EmptyState icon="cart" title="Tu carrito está vacío">
                    <button className="btn btn-primary btn-sm mt-2" type="button" onClick={() => navigate('/catalogo')}>
                        Ver catálogo
                    </button>
                </EmptyState>
            )}

            {!loading && items.length > 0 && (
                <div className="cart-layout">
                    <div className="card-panel">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <h2 className="mb-0">Productos</h2>
                            <button className="btn btn-outline-danger btn-sm" type="button" onClick={clearCart}>
                                Vaciar carrito
                            </button>
                        </div>
                        {items.map((item) => (
                            <div className="cart-item" key={item.productId}>
                                <div className="cart-thumb">
                                    {item.image
                                        ? <img src={item.image} alt={item.name} />
                                        : <i className="bi bi-image text-muted" />}
                                </div>
                                <div className="flex-grow-1">
                                    <strong>{item.name}</strong>
                                    <div className="small text-muted">
                                        {[item.code, item.variant?.color, item.variant?.size].filter(Boolean).join(' · ')}
                                    </div>
                                    {!item.available && (
                                        <div className="small text-danger">Stock insuficiente (disponible: {item.stock}).</div>
                                    )}
                                    <div className="d-flex align-items-center gap-2 mt-1">
                                        <div className="quantity-control">
                                            <button type="button" disabled={busyId === item.productId}
                                                onClick={() => updateQuantity(item, item.quantity - 1)}>−</button>
                                            <span>{item.quantity}</span>
                                            <button type="button" disabled={busyId === item.productId}
                                                onClick={() => updateQuantity(item, item.quantity + 1)}>+</button>
                                        </div>
                                        <span className="small text-muted">{money(item.price)} c/u</span>
                                    </div>
                                </div>
                                <div className="text-end">
                                    <div className="price">{money(item.subtotal)}</div>
                                    <button className="btn btn-link btn-sm text-danger p-0" type="button"
                                        onClick={() => removeItem(item)}>
                                        Quitar
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="cart-summary">
                        <h2 className="h5">Resumen</h2>
                        <dl>
                            <div><dt className="fw-normal text-muted">Productos</dt><dd className="m-0">{data.count}</dd></div>
                            <div><dt className="fw-normal text-muted">Subtotal</dt><dd className="m-0">{money(total)}</dd></div>
                        </dl>
                        <div className="cart-total"><span>Total</span><span>{money(total)}</span></div>

                        {!showCheckout && (
                            <button className="btn btn-primary w-100" type="button"
                                disabled={!allAvailable}
                                onClick={() => setShowCheckout(true)}>
                                Continuar con el pedido
                            </button>
                        )}
                        {!allAvailable && (
                            <div className="small text-danger mt-2">
                                Ajusta las cantidades para continuar.
                            </div>
                        )}

                        {showCheckout && (
                            <form className="d-grid gap-2 mt-3" onSubmit={placeOrder}>
                                {checkoutError && <div className="alert alert-danger py-2 mb-0">{checkoutError}</div>}
                                <h6 className="mb-0">Datos de envío</h6>
                                <input className="form-control form-control-sm" placeholder="Nombre de quien recibe" required
                                    value={shipping.receiverName}
                                    onChange={(e) => setShipping({ ...shipping, receiverName: e.target.value })} />
                                <input className="form-control form-control-sm" placeholder="Teléfono" required
                                    value={shipping.phone}
                                    onChange={(e) => setShipping({ ...shipping, phone: e.target.value })} />
                                <input className="form-control form-control-sm" placeholder="Dirección" required
                                    value={shipping.address}
                                    onChange={(e) => setShipping({ ...shipping, address: e.target.value })} />
                                <div className="row g-2">
                                    <div className="col-6">
                                        <input className="form-control form-control-sm" placeholder="Ciudad" required
                                            value={shipping.city}
                                            onChange={(e) => setShipping({ ...shipping, city: e.target.value })} />
                                    </div>
                                    <div className="col-6">
                                        <input className="form-control form-control-sm" placeholder="Departamento" required
                                            value={shipping.department}
                                            onChange={(e) => setShipping({ ...shipping, department: e.target.value })} />
                                    </div>
                                </div>
                                <input className="form-control form-control-sm" placeholder="Detalles (opcional)"
                                    value={shipping.details}
                                    onChange={(e) => setShipping({ ...shipping, details: e.target.value })} />
                                <textarea className="form-control form-control-sm" rows={2} placeholder="Notas del pedido (opcional)"
                                    value={notes} onChange={(e) => setNotes(e.target.value)} />
                                <div className="d-flex gap-2">
                                    <button className="btn btn-primary flex-fill" disabled={placing}>
                                        {placing ? 'Creando pedido...' : 'Confirmar pedido'}
                                    </button>
                                    <button className="btn btn-outline-secondary" type="button"
                                        onClick={() => setShowCheckout(false)}>
                                        Cancelar
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </Layout>
    );
}

/* ------------------------------------------------------------------ */
/* Mis pedidos                                                         */
/* ------------------------------------------------------------------ */
export function MisPedidos() {
    const { data, error, loading, reload } = useLoad(() => api.get('/orders/my').then((r) => r.items), []);
    const [busyId, setBusyId] = useState(null);
    const [expanded, setExpanded] = useState(null);

    const orders = data ?? [];

    const cancelOrder = async (order) => {
        if (!(await confirmAction('Cancelar pedido', `¿Cancelar el pedido ${order.code}?`))) return;
        setBusyId(order.id);
        try {
            await api.patch(`/orders/${order.id}/cancel`, { reason: 'Cancelado por el cliente' });
            toast('success', 'Pedido cancelado.');
            reload();
        } catch (err) {
            toast('error', err.message);
        } finally {
            setBusyId(null);
        }
    };

    return (
        <Layout title="Mis pedidos" subtitle="Sigue el estado de tus compras.">
            <ErrorAlert error={error} />
            {loading && <Spinner label="Cargando pedidos..." />}

            {!loading && !error && orders.length === 0 && (
                <EmptyState icon="bag" title="Aún no tienes pedidos">
                    Cuando completes una compra aparecerá aquí.
                </EmptyState>
            )}

            {!loading && orders.map((order) => (
                <div className="card-panel" key={order.id}>
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                        <div>
                            <strong>{order.code}</strong>
                            <div className="small text-muted">{formatDate(order.createdAt)}</div>
                        </div>
                        <div className="d-flex align-items-center gap-3">
                            <StatusBadge status={order.status} />
                            <span className="price">{money(order.total)}</span>
                            <button className="btn btn-outline-secondary btn-sm" type="button"
                                onClick={() => setExpanded(expanded === order.id ? null : order.id)}>
                                {expanded === order.id ? 'Ocultar' : 'Ver detalle'}
                            </button>
                            {order.status === 'PENDIENTE' && (
                                <button className="btn btn-outline-danger btn-sm" type="button"
                                    disabled={busyId === order.id}
                                    onClick={() => cancelOrder(order)}>
                                    Cancelar
                                </button>
                            )}
                        </div>
                    </div>

                    {expanded === order.id && (
                        <div className="row g-3 mt-3">
                            <div className="col-lg-7">
                                <h6>Productos</h6>
                                <div className="table-responsive">
                                    <table className="table table-sm mb-0">
                                        <thead>
                                            <tr>
                                                <th>Producto</th>
                                                <th className="text-end">Cant.</th>
                                                <th className="text-end">Precio</th>
                                                <th className="text-end">Subtotal</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {order.items.map((item, index) => (
                                                <tr key={`${order.id}-${index}`}>
                                                    <td>{item.name}</td>
                                                    <td className="text-end">{item.quantity}</td>
                                                    <td className="text-end">{money(item.unitPrice)}</td>
                                                    <td className="text-end">{money(item.subtotal)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                {order.carrier && (
                                    <p className="small text-muted mt-2 mb-0">
                                        Transportadora: {order.carrier}
                                        {order.trackingNumber ? ` · Guía: ${order.trackingNumber}` : ''}
                                    </p>
                                )}
                                <p className="small text-muted mb-0">
                                    Envío: {order.shippingAddress.address}, {order.shippingAddress.city} ({order.shippingAddress.department})
                                </p>
                            </div>
                            <div className="col-lg-5">
                                <h6>Historial</h6>
                                <ul className="timeline">
                                    {order.history.map((entry, index) => (
                                        <li key={`${order.id}-h-${index}`}>
                                            <div className="d-flex justify-content-between">
                                                <StatusBadge status={entry.status} />
                                                <span className="small text-muted">{formatDate(entry.date)}</span>
                                            </div>
                                            {entry.note && <div className="small text-muted mt-1">{entry.note}</div>}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    )}
                </div>
            ))}
        </Layout>
    );
}

/* ------------------------------------------------------------------ */
/* PQRS del cliente                                                    */
/* ------------------------------------------------------------------ */
export function Pqrs() {
    const { data, error, loading, reload } = useLoad(() => api.get('/pqrs/my').then((r) => r.items), []);
    const [form, setForm] = useState({ type: 'peticion', subject: '', description: '' });
    const [busy, setBusy] = useState(false);
    const [formError, setFormError] = useState('');

    const items = data ?? [];

    const submit = async (event) => {
        event.preventDefault();
        setFormError('');
        setBusy(true);
        try {
            await api.post('/pqrs', form);
            setForm({ type: 'peticion', subject: '', description: '' });
            toast('success', 'Solicitud radicada correctamente.');
            reload();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const remove = async (item) => {
        if (!(await confirmAction('Eliminar solicitud', 'Esta acción no se puede deshacer.'))) return;
        try {
            await api.delete(`/pqrs/my/${item.id}`);
            toast('success', 'Solicitud eliminada.');
            reload();
        } catch (err) {
            toast('error', err.message);
        }
    };

    return (
        <Layout title="Mis PQRS" subtitle="Radica y consulta tus peticiones, quejas, reclamos y sugerencias.">
            <div className="row g-3">
                <div className="col-lg-5">
                    <div className="card-panel">
                        <h2>Nueva solicitud</h2>
                        <form className="d-grid gap-3" onSubmit={submit}>
                            {formError && <div className="alert alert-danger py-2 mb-0">{formError}</div>}
                            <div>
                                <label className="form-label" htmlFor="pqrs-type">Tipo</label>
                                <select id="pqrs-type" className="form-select"
                                    value={form.type}
                                    onChange={(e) => setForm({ ...form, type: e.target.value })}>
                                    {PQRS_TYPES.map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="form-label" htmlFor="pqrs-subject">Asunto</label>
                                <input id="pqrs-subject" className="form-control" maxLength={150}
                                    value={form.subject}
                                    onChange={(e) => setForm({ ...form, subject: e.target.value })} />
                            </div>
                            <div>
                                <label className="form-label" htmlFor="pqrs-description">Descripción</label>
                                <textarea id="pqrs-description" className="form-control" rows={5} required minLength={10}
                                    value={form.description}
                                    onChange={(e) => setForm({ ...form, description: e.target.value })} />
                                <div className="form-text">Cuéntanos con detalle (mínimo 10 caracteres).</div>
                            </div>
                            <button className="btn btn-primary" disabled={busy}>
                                {busy ? 'Enviando...' : 'Radicar solicitud'}
                            </button>
                        </form>
                    </div>
                </div>

                <div className="col-lg-7">
                    <div className="card-panel">
                        <h2>Mis solicitudes</h2>
                        <ErrorAlert error={error} />
                        {loading && <Spinner label="Cargando solicitudes..." />}
                        {!loading && !error && items.length === 0 && (
                            <EmptyState icon="chat-left-text" title="Sin solicitudes" />
                        )}
                        {items.map((item) => (
                            <div className="border-bottom py-2" key={item.id}>
                                <div className="d-flex justify-content-between align-items-center gap-2">
                                    <div>
                                        <strong>{TYPE_LABELS[item.type] || item.type}</strong>
                                        {item.subject ? ` · ${item.subject}` : ''}
                                    </div>
                                    <StatusBadge status={item.status} />
                                </div>
                                <p className="small mb-1 mt-1">{item.description}</p>
                                <div className="small text-muted d-flex justify-content-between">
                                    <span>{formatDate(item.createdAt)}</span>
                                    {item.status === 'abierto' && (
                                        <button className="btn btn-link btn-sm text-danger p-0" type="button"
                                            onClick={() => remove(item)}>
                                            Eliminar
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </Layout>
    );
}

/* ------------------------------------------------------------------ */
/* Cuenta                                                              */
/* ------------------------------------------------------------------ */
export function Cuenta() {
    return (
        <Layout title="Mi cuenta" subtitle="Administra tus datos y tu contraseña.">
            <ProfileForm />
        </Layout>
    );
}
