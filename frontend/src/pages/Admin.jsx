import { useState } from 'react';
import { Link } from 'react-router-dom';

import Layout from '../components/Layout';
import ProfileForm from '../components/ProfileForm';
import {
    ErrorAlert, EmptyState, Spinner, StatusBadge, confirmAction,
    formatDate, money, toast, useLoad
} from '../components/ui';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { MANAGERS, ROLE_LABELS } from '../constants/roles';

const TYPE_LABELS = {
    peticion: 'Petición',
    queja: 'Queja',
    reclamo: 'Reclamo',
    sugerencia: 'Sugerencia'
};

const ORDER_STATUSES = ['PENDIENTE', 'CONFIRMADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO', 'CANCELADO'];
const ORDER_TRANSITIONS = {
    PENDIENTE: ['CONFIRMADO', 'CANCELADO'],
    CONFIRMADO: ['EN_PREPARACION', 'CANCELADO'],
    EN_PREPARACION: ['ENVIADO', 'CANCELADO'],
    ENVIADO: ['ENTREGADO'],
    ENTREGADO: [],
    CANCELADO: []
};

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */
export function Dashboard() {
    const { data, error, loading } = useLoad(async () => {
        const [products, orders, users, pqrs] = await Promise.all([
            api.get('/products?limit=100&status=all'),
            api.get('/orders?limit=100&status=all'),
            api.get('/users?limit=100&status=all'),
            api.get('/pqrs?limit=100')
        ]);
        return {
            products: products.items,
            orders: orders.items,
            users: users.items,
            pqrs: pqrs.items
        };
    }, []);

    if (loading) {
        return (
            <Layout title="Administración" subtitle="Resumen general de la operación.">
                <Spinner label="Cargando indicadores..." />
            </Layout>
        );
    }

    const products = data?.products ?? [];
    const orders = data?.orders ?? [];
    const users = data?.users ?? [];
    const pqrs = data?.pqrs ?? [];

    const lowStock = products.filter((p) => p.stock <= p.minStock);
    const activeOrders = orders.filter((o) => !['ENTREGADO', 'CANCELADO'].includes(o.status));
    const sales = orders.filter((o) => o.status !== 'CANCELADO').reduce((sum, o) => sum + o.total, 0);
    const openPqrs = pqrs.filter((p) => ['abierto', 'en_revision'].includes(p.status));
    const activeUsers = users.filter((u) => u.status);

    return (
        <Layout title="Administración" subtitle="Resumen general de la operación.">
            <ErrorAlert error={error} />

            <div className="stat-grid">
                <div className="stat"><i className="bi bi-box-seam" /><span>Productos</span><strong>{products.length}</strong></div>
                <div className="stat"><i className="bi bi-bag-check" /><span>Pedidos activos</span><strong>{activeOrders.length}</strong></div>
                <div className="stat"><i className="bi bi-cash-coin" /><span>Ventas</span><strong>{money(sales)}</strong></div>
                <div className="stat"><i className="bi bi-people" /><span>Usuarios activos</span><strong>{activeUsers.length}</strong></div>
                <div className="stat"><i className="bi bi-exclamation-triangle" /><span>Stock bajo</span><strong>{lowStock.length}</strong></div>
                <div className="stat"><i className="bi bi-chat-left-text" /><span>PQRS abiertas</span><strong>{openPqrs.length}</strong></div>
            </div>

            <div className="row g-3">
                <div className="col-lg-7">
                    <div className="card-panel h-100">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <h2 className="mb-0">Pedidos recientes</h2>
                            <Link className="btn btn-outline-primary btn-sm" to="/pedidos-admin">Ver todos</Link>
                        </div>
                        {orders.length === 0 && <p className="text-muted small mb-0">Sin pedidos registrados.</p>}
                        {orders.length > 0 && (
                            <div className="table-responsive">
                                <table className="table table-sm mb-0">
                                    <thead>
                                        <tr>
                                            <th>Código</th>
                                            <th>Cliente</th>
                                            <th>Estado</th>
                                            <th className="text-end">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {orders.slice(0, 6).map((order) => (
                                            <tr key={order.id}>
                                                <td>{order.code}</td>
                                                <td>{order.userName}</td>
                                                <td><StatusBadge status={order.status} /></td>
                                                <td className="text-end">{money(order.total)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>

                <div className="col-lg-5">
                    <div className="card-panel">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <h2 className="mb-0">Productos con stock bajo</h2>
                            <Link className="btn btn-outline-primary btn-sm" to="/productos">Productos</Link>
                        </div>
                        {lowStock.length === 0 && <p className="text-muted small mb-0">Todo el stock está por encima del mínimo.</p>}
                        <ul className="list-unstyled mb-0">
                            {lowStock.slice(0, 8).map((product) => (
                                <li key={product.id} className="d-flex justify-content-between border-bottom py-1">
                                    <span className="small">{product.name}</span>
                                    <span className="small text-danger">{product.stock} / mín. {product.minStock}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="card-panel mb-0">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <h2 className="mb-0">PQRS recientes</h2>
                            <Link className="btn btn-outline-primary btn-sm" to="/pqrs-admin">Ver bandeja</Link>
                        </div>
                        {pqrs.length === 0 && <p className="text-muted small mb-0">Sin solicitudes.</p>}
                        <ul className="list-unstyled mb-0">
                            {pqrs.slice(0, 5).map((item) => (
                                <li key={item.id} className="d-flex justify-content-between border-bottom py-1">
                                    <span className="small text-truncate me-2">{item.subject || item.description}</span>
                                    <StatusBadge status={item.status} />
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </Layout>
    );
}

/* ------------------------------------------------------------------ */
/* Productos                                                           */
/* ------------------------------------------------------------------ */
const EMPTY_PRODUCT = {
    code: '', name: '', kind: 'TERMINADO', category: '', material: '', color: '',
    size: 'N/A', unit: 'UNIDAD', description: '', location: '',
    stock: 0, minStock: 5, unitPrice: 0, salePrice: 0
};

export function Productos() {
    const { usuario } = useAuth();
    const canManage = MANAGERS.includes(usuario.role);

    const [search, setSearch] = useState('');
    const [applied, setApplied] = useState('');
    const [kind, setKind] = useState('');
    const [status, setStatus] = useState('all');

    const { data, error, loading, reload } = useLoad(() => {
        const params = new URLSearchParams({ limit: '100', status });
        if (applied) params.set('search', applied);
        if (kind) params.set('kind', kind);
        return api.get(`/products?${params.toString()}`);
    }, [applied, kind, status]);

    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY_PRODUCT);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const products = data?.items ?? [];

    const openNew = () => { setEditing({}); setForm({ ...EMPTY_PRODUCT }); setFormError(''); };
    const openEdit = (product) => {
        setEditing(product);
        setForm({
            code: product.code, name: product.name, kind: product.kind,
            category: product.category || '', material: product.material || '',
            color: product.color || '', size: product.size || 'N/A',
            unit: product.unit || 'UNIDAD', description: product.description || '',
            location: product.location || '', stock: product.stock,
            minStock: product.minStock, unitPrice: product.unitPrice, salePrice: product.salePrice
        });
        setFormError('');
    };

    const save = async (event) => {
        event.preventDefault();
        setFormError('');
        setSaving(true);
        try {
            const payload = {
                ...form,
                stock: Number(form.stock) || 0,
                minStock: Number(form.minStock) || 0,
                unitPrice: Number(form.unitPrice) || 0,
                salePrice: Number(form.salePrice) || 0
            };
            if (editing?.id) {
                await api.put(`/products/${editing.id}`, payload);
                toast('success', 'Producto actualizado.');
            } else {
                await api.post('/products', payload);
                toast('success', 'Producto creado.');
            }
            setEditing(null);
            reload();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const deactivate = async (product) => {
        if (!(await confirmAction('Desactivar producto', `¿Desactivar "${product.name}"?`))) return;
        try {
            await api.delete(`/products/${product.id}`);
            toast('success', 'Producto desactivado.');
            reload();
        } catch (err) {
            toast('error', err.message);
        }
    };

    const restore = async (product) => {
        try {
            await api.patch(`/products/${product.id}/restore`);
            toast('success', 'Producto reactivado.');
            reload();
        } catch (err) {
            toast('error', err.message);
        }
    };

    return (
        <Layout title="Productos" subtitle="Catálogo interno de productos terminados y materias primas.">
            <div className="toolbar">
                <input className="form-control" placeholder="Buscar por nombre, código..." value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') setApplied(search.trim()); }} />
                <button className="btn btn-outline-secondary" type="button" onClick={() => setApplied(search.trim())}>
                    <i className="bi bi-search" />
                </button>
                <select className="form-select" value={kind} onChange={(e) => setKind(e.target.value)}>
                    <option value="">Todos los tipos</option>
                    <option value="TERMINADO">Terminados</option>
                    <option value="MATERIAL">Materiales</option>
                </select>
                <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="all">Todos los estados</option>
                    <option value="true">Activos</option>
                    <option value="false">Inactivos</option>
                </select>
                {canManage && (
                    <button className="btn btn-primary ms-auto" type="button" onClick={openNew}>
                        <i className="bi bi-plus-lg" /> Nuevo producto
                    </button>
                )}
            </div>

            {editing && (
                <div className="card-panel">
                    <h2>{editing.id ? 'Editar producto' : 'Nuevo producto'}</h2>
                    <form className="row g-2" onSubmit={save}>
                        {formError && <div className="col-12"><div className="alert alert-danger py-2 mb-0">{formError}</div></div>}
                        <div className="col-sm-3">
                            <label className="form-label">Código</label>
                            <input className="form-control" required maxLength={30} value={form.code}
                                onChange={(e) => setForm({ ...form, code: e.target.value })} />
                        </div>
                        <div className="col-sm-5">
                            <label className="form-label">Nombre</label>
                            <input className="form-control" required maxLength={100} value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })} />
                        </div>
                        <div className="col-sm-4">
                            <label className="form-label">Tipo</label>
                            <select className="form-select" value={form.kind}
                                onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                                <option value="TERMINADO">Terminado</option>
                                <option value="MATERIAL">Materia prima</option>
                            </select>
                        </div>
                        <div className="col-sm-4">
                            <label className="form-label">Categoría</label>
                            <input className="form-control" maxLength={40} value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })} />
                        </div>
                        <div className="col-sm-4">
                            <label className="form-label">Material</label>
                            <input className="form-control" maxLength={80} value={form.material}
                                onChange={(e) => setForm({ ...form, material: e.target.value })} />
                        </div>
                        <div className="col-sm-4">
                            <label className="form-label">Color</label>
                            <input className="form-control" maxLength={50} value={form.color}
                                onChange={(e) => setForm({ ...form, color: e.target.value })} />
                        </div>
                        <div className="col-sm-3">
                            <label className="form-label">Talla</label>
                            <input className="form-control" maxLength={20} value={form.size}
                                onChange={(e) => setForm({ ...form, size: e.target.value })} />
                        </div>
                        <div className="col-sm-3">
                            <label className="form-label">Unidad</label>
                            <input className="form-control" maxLength={20} value={form.unit}
                                onChange={(e) => setForm({ ...form, unit: e.target.value })} />
                        </div>
                        <div className="col-sm-3">
                            <label className="form-label">Stock inicial</label>
                            <input type="number" min="0" step="0.01" className="form-control"
                                disabled={Boolean(editing.id)} value={form.stock}
                                onChange={(e) => setForm({ ...form, stock: e.target.value })} />
                        </div>
                        <div className="col-sm-3">
                            <label className="form-label">Stock mínimo</label>
                            <input type="number" min="0" step="0.01" className="form-control" value={form.minStock}
                                onChange={(e) => setForm({ ...form, minStock: e.target.value })} />
                        </div>
                        <div className="col-sm-3">
                            <label className="form-label">Costo unitario</label>
                            <input type="number" min="0" step="0.01" className="form-control" value={form.unitPrice}
                                onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} />
                        </div>
                        <div className="col-sm-3">
                            <label className="form-label">Precio de venta</label>
                            <input type="number" min="0" step="0.01" className="form-control" value={form.salePrice}
                                onChange={(e) => setForm({ ...form, salePrice: e.target.value })} />
                        </div>
                        <div className="col-sm-6">
                            <label className="form-label">Ubicación</label>
                            <input className="form-control" maxLength={80} value={form.location}
                                onChange={(e) => setForm({ ...form, location: e.target.value })} />
                        </div>
                        <div className="col-12">
                            <label className="form-label">Descripción</label>
                            <textarea className="form-control" rows={2} maxLength={400} value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })} />
                        </div>
                        <div className="col-12 d-flex gap-2">
                            <button className="btn btn-primary" disabled={saving}>
                                {saving ? 'Guardando...' : 'Guardar'}
                            </button>
                            <button className="btn btn-outline-secondary" type="button" onClick={() => setEditing(null)}>
                                Cancelar
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <ErrorAlert error={error} />
            {loading && <Spinner label="Cargando productos..." />}

            {!loading && !error && products.length === 0 && (
                <EmptyState icon="box-seam" title="Sin productos" />
            )}

            {!loading && products.length > 0 && (
                <div className="table-responsive card-panel">
                    <table className="table mb-0">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Producto</th>
                                <th>Tipo</th>
                                <th className="text-end">Stock</th>
                                <th className="text-end">Costo</th>
                                <th className="text-end">Venta</th>
                                <th>Estado</th>
                                {canManage && <th className="text-end">Acciones</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {products.map((product) => (
                                <tr key={product.id}>
                                    <td className="small">{product.code}</td>
                                    <td>
                                        <strong className="small">{product.name}</strong>
                                        <div className="small text-muted">{[product.category, product.color, product.size].filter(Boolean).join(' · ')}</div>
                                    </td>
                                    <td className="small">{product.kind === 'MATERIAL' ? 'Materia prima' : 'Terminado'}</td>
                                    <td className={`text-end ${product.stock <= product.minStock ? 'text-danger fw-bold' : ''}`}>
                                        {product.stock}
                                    </td>
                                    <td className="text-end small">{money(product.unitPrice)}</td>
                                    <td className="text-end small">{money(product.salePrice)}</td>
                                    <td>
                                        <span className={`badge text-bg-${product.status ? 'success' : 'secondary'}`}>
                                            {product.status ? 'Activo' : 'Inactivo'}
                                        </span>
                                    </td>
                                    {canManage && (
                                        <td className="text-end">
                                            <div className="btn-group btn-group-sm">
                                                <button className="btn btn-outline-secondary" type="button" onClick={() => openEdit(product)}>
                                                    Editar
                                                </button>
                                                {product.status
                                                    ? <button className="btn btn-outline-danger" type="button" onClick={() => deactivate(product)}>Desactivar</button>
                                                    : <button className="btn btn-outline-success" type="button" onClick={() => restore(product)}>Activar</button>}
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Layout>
    );
}

/* ------------------------------------------------------------------ */
/* Inventario                                                          */
/* ------------------------------------------------------------------ */
const EMPTY_MOVEMENT = { productId: '', quantity: '', newStock: '', unitCost: '', reason: '', referenceDocument: '' };

export function Inventario() {
    const { usuario } = useAuth();
    const canManage = MANAGERS.includes(usuario.role);

    const productsLoad = useLoad(() => api.get('/products?limit=100&status=all').then((r) => r.items), []);
    const movementsLoad = useLoad(() => api.get('/inventory/movements?limit=50'), []);

    const [tab, setTab] = useState('ENTRADA');
    const [form, setForm] = useState(EMPTY_MOVEMENT);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const products = productsLoad.data ?? [];
    const movements = movementsLoad.data?.items ?? [];

    const submit = async (event) => {
        event.preventDefault();
        setFormError('');
        setSaving(true);
        try {
            if (tab === 'ENTRADA') {
                await api.post('/inventory/movements/entry', {
                    productId: Number(form.productId),
                    quantity: Number(form.quantity),
                    unitCost: form.unitCost === '' ? undefined : Number(form.unitCost),
                    reason: form.reason,
                    referenceDocument: form.referenceDocument || undefined
                });
            } else if (tab === 'SALIDA') {
                await api.post('/inventory/movements/exit', {
                    productId: Number(form.productId),
                    quantity: Number(form.quantity),
                    reason: form.reason,
                    referenceDocument: form.referenceDocument || undefined
                });
            } else {
                await api.post('/inventory/movements/adjustment', {
                    productId: Number(form.productId),
                    newStock: Number(form.newStock),
                    reason: form.reason
                });
            }
            toast('success', 'Movimiento registrado correctamente.');
            setForm(EMPTY_MOVEMENT);
            movementsLoad.reload();
            productsLoad.reload();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const TYPE_TONES = { ENTRADA: 'success', SALIDA: 'danger', AJUSTE: 'warning' };

    return (
        <Layout title="Inventario" subtitle="Entradas, salidas, ajustes y Kardex.">
            <div className="row g-3">
                {canManage && (
                    <div className="col-lg-4">
                        <div className="card-panel">
                            <h2>Registrar movimiento</h2>
                            <ul className="nav nav-pills nav-fill mb-3">
                                {['ENTRADA', 'SALIDA', 'AJUSTE'].map((value) => (
                                    <li className="nav-item" key={value}>
                                        <button className={`nav-link btn-sm ${tab === value ? 'active' : ''}`}
                                            type="button" onClick={() => { setTab(value); setFormError(''); }}>
                                            {value === 'ENTRADA' ? 'Entrada' : value === 'SALIDA' ? 'Salida' : 'Ajuste'}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                            <form className="d-grid gap-2" onSubmit={submit}>
                                {formError && <div className="alert alert-danger py-2 mb-0">{formError}</div>}
                                <select className="form-select" required value={form.productId}
                                    onChange={(e) => setForm({ ...form, productId: e.target.value })}>
                                    <option value="">Selecciona un producto</option>
                                    {products.map((product) => (
                                        <option key={product.id} value={product.id}>
                                            {product.code} · {product.name} (stock {product.stock})
                                        </option>
                                    ))}
                                </select>

                                {tab !== 'AJUSTE' && (
                                    <input type="number" min="0.01" step="0.01" className="form-control" required
                                        placeholder="Cantidad" value={form.quantity}
                                        onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
                                )}
                                {tab === 'AJUSTE' && (
                                    <input type="number" min="0" step="0.01" className="form-control" required
                                        placeholder="Nuevo stock (valor exacto)" value={form.newStock}
                                        onChange={(e) => setForm({ ...form, newStock: e.target.value })} />
                                )}
                                {tab === 'ENTRADA' && (
                                    <input type="number" min="0" step="0.01" className="form-control"
                                        placeholder="Costo unitario (opcional)" value={form.unitCost}
                                        onChange={(e) => setForm({ ...form, unitCost: e.target.value })} />
                                )}
                                <input className="form-control" required maxLength={250} placeholder="Motivo"
                                    value={form.reason}
                                    onChange={(e) => setForm({ ...form, reason: e.target.value })} />
                                {tab !== 'AJUSTE' && (
                                    <input className="form-control" maxLength={80} placeholder="Documento de referencia (opcional)"
                                        value={form.referenceDocument}
                                        onChange={(e) => setForm({ ...form, referenceDocument: e.target.value })} />
                                )}
                                <button className="btn btn-primary" disabled={saving}>
                                    {saving ? 'Registrando...' : 'Registrar movimiento'}
                                </button>
                            </form>
                        </div>
                    </div>
                )}

                <div className={canManage ? 'col-lg-8' : 'col-12'}>
                    <div className="card-panel">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <h2 className="mb-0">Kardex</h2>
                            <button className="btn btn-outline-secondary btn-sm" type="button" onClick={movementsLoad.reload}>
                                <i className="bi bi-arrow-clockwise" /> Actualizar
                            </button>
                        </div>
                        <ErrorAlert error={movementsLoad.error} />
                        {movementsLoad.loading && <Spinner label="Cargando movimientos..." />}
                        {!movementsLoad.loading && !movementsLoad.error && movements.length === 0 && (
                            <EmptyState icon="boxes" title="Sin movimientos" />
                        )}
                        {!movementsLoad.loading && movements.length > 0 && (
                            <div className="table-responsive">
                                <table className="table table-sm mb-0">
                                    <thead>
                                        <tr>
                                            <th>Fecha</th>
                                            <th>Producto</th>
                                            <th>Tipo</th>
                                            <th className="text-end">Cant.</th>
                                            <th className="text-end">Stock</th>
                                            <th>Motivo</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {movements.map((movement) => (
                                            <tr key={movement.id}>
                                                <td className="small text-muted">{formatDate(movement.createdAt)}</td>
                                                <td className="small">
                                                    <strong>{movement.productCode}</strong> · {movement.productName}
                                                </td>
                                                <td>
                                                    <span className={`badge text-bg-${TYPE_TONES[movement.type] || 'secondary'}`}>
                                                        {movement.type}
                                                    </span>
                                                </td>
                                                <td className="text-end small">{movement.quantity}</td>
                                                <td className="text-end small">{movement.stockAfter}</td>
                                                <td className="small text-muted">{movement.reason}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Layout>
    );
}

/* ------------------------------------------------------------------ */
/* Proveedores                                                         */
/* ------------------------------------------------------------------ */
const EMPTY_SUPPLIER = {
    name: '', nit: '', contactName: '', phone: '', email: '', address: '',
    suppliedMaterials: '', notes: ''
};

export function Proveedores() {
    const { data, error, loading, reload } = useLoad(
        () => api.get('/suppliers?limit=100&status=all').then((r) => r.items), []
    );

    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY_SUPPLIER);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const suppliers = data ?? [];

    const openNew = () => { setEditing({}); setForm({ ...EMPTY_SUPPLIER }); setFormError(''); };
    const openEdit = (supplier) => {
        setEditing(supplier);
        setForm({
            name: supplier.name, nit: supplier.nit || '', contactName: supplier.contactName || '',
            phone: supplier.phone, email: supplier.email || '', address: supplier.address,
            suppliedMaterials: (supplier.suppliedMaterials || []).join(', '), notes: supplier.notes || ''
        });
        setFormError('');
    };

    const save = async (event) => {
        event.preventDefault();
        setFormError('');
        setSaving(true);
        try {
            const payload = {
                ...form,
                suppliedMaterials: form.suppliedMaterials
                    .split(',')
                    .map((item) => item.trim())
                    .filter(Boolean)
            };
            if (editing?.id) {
                await api.put(`/suppliers/${editing.id}`, payload);
                toast('success', 'Proveedor actualizado.');
            } else {
                await api.post('/suppliers', payload);
                toast('success', 'Proveedor creado.');
            }
            setEditing(null);
            reload();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const deactivate = async (supplier) => {
        if (!(await confirmAction('Desactivar proveedor', `¿Desactivar "${supplier.name}"?`))) return;
        try {
            await api.delete(`/suppliers/${supplier.id}`);
            toast('success', 'Proveedor desactivado.');
            reload();
        } catch (err) {
            toast('error', err.message);
        }
    };

    const restore = async (supplier) => {
        try {
            await api.patch(`/suppliers/${supplier.id}/restore`);
            toast('success', 'Proveedor reactivado.');
            reload();
        } catch (err) {
            toast('error', err.message);
        }
    };

    return (
        <Layout title="Proveedores" subtitle="Administra los aliados que abastecen el inventario.">
            <div className="toolbar">
                <button className="btn btn-primary ms-auto" type="button" onClick={openNew}>
                    <i className="bi bi-plus-lg" /> Nuevo proveedor
                </button>
            </div>

            {editing && (
                <div className="card-panel">
                    <h2>{editing.id ? 'Editar proveedor' : 'Nuevo proveedor'}</h2>
                    <form className="row g-2" onSubmit={save}>
                        {formError && <div className="col-12"><div className="alert alert-danger py-2 mb-0">{formError}</div></div>}
                        <div className="col-sm-6">
                            <label className="form-label">Nombre</label>
                            <input className="form-control" required maxLength={100} value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })} />
                        </div>
                        <div className="col-sm-3">
                            <label className="form-label">NIT</label>
                            <input className="form-control" maxLength={25} value={form.nit}
                                onChange={(e) => setForm({ ...form, nit: e.target.value })} />
                        </div>
                        <div className="col-sm-3">
                            <label className="form-label">Contacto</label>
                            <input className="form-control" maxLength={80} value={form.contactName}
                                onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
                        </div>
                        <div className="col-sm-4">
                            <label className="form-label">Teléfono</label>
                            <input className="form-control" required maxLength={20} value={form.phone}
                                onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                        </div>
                        <div className="col-sm-4">
                            <label className="form-label">Correo</label>
                            <input type="email" className="form-control" maxLength={150} value={form.email}
                                onChange={(e) => setForm({ ...form, email: e.target.value })} />
                        </div>
                        <div className="col-sm-4">
                            <label className="form-label">Dirección</label>
                            <input className="form-control" required maxLength={150} value={form.address}
                                onChange={(e) => setForm({ ...form, address: e.target.value })} />
                        </div>
                        <div className="col-sm-6">
                            <label className="form-label">Materiales que suministra (separados por coma)</label>
                            <input className="form-control" value={form.suppliedMaterials}
                                onChange={(e) => setForm({ ...form, suppliedMaterials: e.target.value })} />
                        </div>
                        <div className="col-sm-6">
                            <label className="form-label">Notas</label>
                            <input className="form-control" maxLength={300} value={form.notes}
                                onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                        </div>
                        <div className="col-12 d-flex gap-2">
                            <button className="btn btn-primary" disabled={saving}>
                                {saving ? 'Guardando...' : 'Guardar'}
                            </button>
                            <button className="btn btn-outline-secondary" type="button" onClick={() => setEditing(null)}>
                                Cancelar
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <ErrorAlert error={error} />
            {loading && <Spinner label="Cargando proveedores..." />}

            {!loading && !error && suppliers.length === 0 && (
                <EmptyState icon="truck" title="Sin proveedores" />
            )}

            {!loading && suppliers.length > 0 && (
                <div className="table-responsive card-panel">
                    <table className="table mb-0">
                        <thead>
                            <tr>
                                <th>Proveedor</th>
                                <th>Contacto</th>
                                <th>Teléfono</th>
                                <th>Materiales</th>
                                <th>Estado</th>
                                <th className="text-end">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {suppliers.map((supplier) => (
                                <tr key={supplier.id}>
                                    <td>
                                        <strong className="small">{supplier.name}</strong>
                                        <div className="small text-muted">{supplier.nit}</div>
                                    </td>
                                    <td className="small">{supplier.contactName}<div className="text-muted">{supplier.email}</div></td>
                                    <td className="small">{supplier.phone}</td>
                                    <td className="small">{(supplier.suppliedMaterials || []).join(', ')}</td>
                                    <td>
                                        <span className={`badge text-bg-${supplier.status ? 'success' : 'secondary'}`}>
                                            {supplier.status ? 'Activo' : 'Inactivo'}
                                        </span>
                                    </td>
                                    <td className="text-end">
                                        <div className="btn-group btn-group-sm">
                                            <button className="btn btn-outline-secondary" type="button" onClick={() => openEdit(supplier)}>Editar</button>
                                            {supplier.status
                                                ? <button className="btn btn-outline-danger" type="button" onClick={() => deactivate(supplier)}>Desactivar</button>
                                                : <button className="btn btn-outline-success" type="button" onClick={() => restore(supplier)}>Activar</button>}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Layout>
    );
}

/* ------------------------------------------------------------------ */
/* Ventas                                                              */
/* ------------------------------------------------------------------ */
export function Ventas() {
    const { data, error, loading, reload } = useLoad(() => api.get('/orders?limit=100&status=all'), []);
    const [statusFilter, setStatusFilter] = useState('');

    const orders = data?.items ?? [];
    const filtered = statusFilter ? orders.filter((o) => o.status === statusFilter) : orders;

    const validSales = orders.filter((o) => o.status !== 'CANCELADO');
    const totalSales = validSales.reduce((sum, o) => sum + o.total, 0);
    const ticketAverage = validSales.length ? totalSales / validSales.length : 0;
    const counts = ORDER_STATUSES.map((status) => ({
        status,
        count: orders.filter((o) => o.status === status).length
    }));

    return (
        <Layout title="Ventas" subtitle="Resumen de pedidos y facturación.">
            <ErrorAlert error={error} />
            {loading && <Spinner label="Cargando ventas..." />}

            {!loading && (
                <>
                    <div className="stat-grid">
                        <div className="stat"><i className="bi bi-cash-coin" /><span>Ventas totales</span><strong>{money(totalSales)}</strong></div>
                        <div className="stat"><i className="bi bi-receipt" /><span>Pedidos válidos</span><strong>{validSales.length}</strong></div>
                        <div className="stat"><i className="bi bi-graph-up" /><span>Ticket promedio</span><strong>{money(ticketAverage)}</strong></div>
                    </div>

                    <div className="card-panel">
                        <h2>Pedidos por estado</h2>
                        <div className="d-flex flex-wrap gap-2">
                            {counts.map(({ status, count }) => (
                                <div className="border rounded px-3 py-2" key={status}>
                                    <StatusBadge status={status} /> <strong className="ms-2">{count}</strong>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="card-panel">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <h2 className="mb-0">Pedidos</h2>
                            <div className="d-flex gap-2">
                                <select className="form-select form-select-sm" value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}>
                                    <option value="">Todos los estados</option>
                                    {ORDER_STATUSES.map((status) => (
                                        <option key={status} value={status}>{status}</option>
                                    ))}
                                </select>
                                <button className="btn btn-outline-secondary btn-sm" type="button" onClick={reload}>
                                    <i className="bi bi-arrow-clockwise" />
                                </button>
                            </div>
                        </div>
                        {filtered.length === 0 && <EmptyState icon="receipt" title="Sin pedidos" />}
                        {filtered.length > 0 && (
                            <div className="table-responsive">
                                <table className="table table-sm mb-0">
                                    <thead>
                                        <tr>
                                            <th>Código</th>
                                            <th>Cliente</th>
                                            <th>Estado</th>
                                            <th className="text-end">Total</th>
                                            <th>Fecha</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filtered.map((order) => (
                                            <tr key={order.id}>
                                                <td className="small">{order.code}</td>
                                                <td className="small">{order.userName}<div className="text-muted">{order.userEmail}</div></td>
                                                <td><StatusBadge status={order.status} /></td>
                                                <td className="text-end small">{money(order.total)}</td>
                                                <td className="small text-muted">{formatDate(order.createdAt)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}
        </Layout>
    );
}

/* ------------------------------------------------------------------ */
/* Pedidos (personal)                                                  */
/* ------------------------------------------------------------------ */
export function PedidosAdmin() {
    const { data, error, loading, reload } = useLoad(() => api.get('/orders?limit=100&status=all'), []);
    const [statusFilter, setStatusFilter] = useState('');
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState(null);
    const [note, setNote] = useState('');
    const [carrier, setCarrier] = useState('');
    const [tracking, setTracking] = useState('');
    const [busy, setBusy] = useState(false);

    const orders = data?.items ?? [];
    const term = search.trim().toLowerCase();
    const filtered = orders.filter((order) => {
        if (statusFilter && order.status !== statusFilter) return false;
        if (!term) return true;
        return [order.code, order.userName, order.userEmail]
            .filter(Boolean)
            .some((value) => value.toLowerCase().includes(term));
    });

    const openDetail = (order) => {
        setSelected(order);
        setNote('');
        setCarrier(order.carrier || '');
        setTracking(order.trackingNumber || '');
    };

    const applyStatus = async (nextStatus) => {
        if (!selected) return;
        setBusy(true);
        try {
            const payload = { status: nextStatus, note: note || undefined };
            if (nextStatus === 'ENVIADO') {
                payload.carrier = carrier || undefined;
                payload.trackingNumber = tracking || undefined;
            }
            const response = await api.patch(`/orders/${selected.id}/status`, payload);
            setSelected(response.data);
            setNote('');
            toast('success', `Pedido actualizado a ${nextStatus}.`);
            reload();
        } catch (err) {
            toast('error', err.message);
        } finally {
            setBusy(false);
        }
    };

    const nextStatuses = selected ? (ORDER_TRANSITIONS[selected.status] ?? []) : [];

    return (
        <Layout title="Pedidos" subtitle="Gestiona el ciclo de vida de cada pedido.">
            <div className="toolbar">
                <input className="form-control" placeholder="Buscar por código o cliente..." value={search}
                    onChange={(e) => setSearch(e.target.value)} />
                <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="">Todos los estados</option>
                    {ORDER_STATUSES.map((status) => (
                        <option key={status} value={status}>{status}</option>
                    ))}
                </select>
                <button className="btn btn-outline-secondary ms-auto" type="button" onClick={reload}>
                    <i className="bi bi-arrow-clockwise" /> Actualizar
                </button>
            </div>

            <ErrorAlert error={error} />
            {loading && <Spinner label="Cargando pedidos..." />}

            {!loading && !error && filtered.length === 0 && (
                <EmptyState icon="bag-check" title="Sin pedidos" />
            )}

            {!loading && filtered.length > 0 && (
                <div className="table-responsive card-panel">
                    <table className="table mb-0">
                        <thead>
                            <tr>
                                <th>Código</th>
                                <th>Cliente</th>
                                <th>Estado</th>
                                <th className="text-end">Total</th>
                                <th>Fecha</th>
                                <th className="text-end">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((order) => (
                                <tr key={order.id}>
                                    <td className="small">{order.code}</td>
                                    <td className="small">{order.userName}<div className="text-muted">{order.userEmail}</div></td>
                                    <td><StatusBadge status={order.status} /></td>
                                    <td className="text-end small">{money(order.total)}</td>
                                    <td className="small text-muted">{formatDate(order.createdAt)}</td>
                                    <td className="text-end">
                                        <button className="btn btn-outline-primary btn-sm" type="button" onClick={() => openDetail(order)}>
                                            Gestionar
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {selected && (
                <div className="card-panel">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                        <h2 className="mb-0">Pedido {selected.code}</h2>
                        <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => setSelected(null)}>
                            Cerrar
                        </button>
                    </div>

                    <div className="row g-3">
                        <div className="col-lg-7">
                            <h6>Productos</h6>
                            <div className="table-responsive">
                                <table className="table table-sm mb-0">
                                    <thead>
                                        <tr>
                                            <th>Producto</th>
                                            <th className="text-end">Cant.</th>
                                            <th className="text-end">Subtotal</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {selected.items.map((item, index) => (
                                            <tr key={`${selected.id}-${index}`}>
                                                <td>{item.name}</td>
                                                <td className="text-end">{item.quantity}</td>
                                                <td className="text-end">{money(item.subtotal)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <p className="small text-muted mt-2 mb-0">
                                Envío: {selected.shippingAddress.address}, {selected.shippingAddress.city} ({selected.shippingAddress.department})
                                · {selected.shippingAddress.receiverName} · {selected.shippingAddress.phone}
                            </p>
                            {selected.notes && <p className="small text-muted mb-0">Notas: {selected.notes}</p>}
                        </div>
                        <div className="col-lg-5">
                            <h6>Cambiar estado</h6>
                            <div className="d-flex align-items-center gap-2 mb-2">
                                <StatusBadge status={selected.status} />
                                <span className="fw-bold">{money(selected.total)}</span>
                            </div>
                            {nextStatuses.length === 0 && (
                                <p className="small text-muted">Este pedido no admite más cambios de estado.</p>
                            )}
                            {nextStatuses.length > 0 && (
                                <div className="d-grid gap-2 mb-2">
                                    {nextStatuses.map((status) => (
                                        <button key={status} className="btn btn-outline-primary btn-sm" type="button"
                                            disabled={busy} onClick={() => applyStatus(status)}>
                                            Pasar a {status}
                                        </button>
                                    ))}
                                </div>
                            )}
                            <input className="form-control form-control-sm mb-2" placeholder="Nota del cambio (opcional)"
                                value={note} onChange={(e) => setNote(e.target.value)} />
                            <input className="form-control form-control-sm mb-2" placeholder="Transportadora"
                                value={carrier} onChange={(e) => setCarrier(e.target.value)} />
                            <input className="form-control form-control-sm mb-2" placeholder="Número de guía"
                                value={tracking} onChange={(e) => setTracking(e.target.value)} />
                            <div className="small text-muted">
                                La transportadora y la guía se guardan al pasar a ENVIADO.
                            </div>
                        </div>
                    </div>

                    <div className="mt-3">
                        <h6>Historial</h6>
                        <ul className="timeline mb-0">
                            {selected.history.map((entry, index) => (
                                <li key={`${selected.id}-h-${index}`}>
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
        </Layout>
    );
}

/* ------------------------------------------------------------------ */
/* PQRS (personal)                                                     */
/* ------------------------------------------------------------------ */
export function PqrsAdmin() {
    const { data, error, loading, reload } = useLoad(() => api.get('/pqrs?limit=100'), []);
    const [statusFilter, setStatusFilter] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState(null);
    const [busy, setBusy] = useState(false);

    const items = data?.items ?? [];
    const term = search.trim().toLowerCase();
    const filtered = items.filter((item) => {
        if (statusFilter && item.status !== statusFilter) return false;
        if (typeFilter && item.type !== typeFilter) return false;
        if (!term) return true;
        return [item.subject, item.description, item.userName, item.userEmail, item.contactEmail]
            .filter(Boolean)
            .some((value) => value.toLowerCase().includes(term));
    });

    const changeStatus = async (status) => {
        if (!selected) return;
        setBusy(true);
        try {
            const response = await api.patch(`/pqrs/${selected.id}`, { status });
            setSelected(response.data);
            toast('success', 'Estado actualizado.');
            reload();
        } catch (err) {
            toast('error', err.message);
        } finally {
            setBusy(false);
        }
    };

    const remove = async (item) => {
        if (!(await confirmAction('Eliminar solicitud', 'Esta acción no se puede deshacer.'))) return;
        try {
            await api.delete(`/pqrs/${item.id}`);
            if (selected?.id === item.id) setSelected(null);
            toast('success', 'Solicitud eliminada.');
            reload();
        } catch (err) {
            toast('error', err.message);
        }
    };

    return (
        <Layout title="PQRS" subtitle="Bandeja de peticiones, quejas, reclamos y sugerencias.">
            <div className="toolbar">
                <input className="form-control" placeholder="Buscar..." value={search}
                    onChange={(e) => setSearch(e.target.value)} />
                <select className="form-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                    <option value="">Todos los tipos</option>
                    {Object.entries(TYPE_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                    ))}
                </select>
                <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="">Todos los estados</option>
                    <option value="abierto">Abierta</option>
                    <option value="en_revision">En revisión</option>
                    <option value="resuelto">Resuelta</option>
                    <option value="cerrado">Cerrada</option>
                </select>
                <button className="btn btn-outline-secondary ms-auto" type="button" onClick={reload}>
                    <i className="bi bi-arrow-clockwise" /> Actualizar
                </button>
            </div>

            <ErrorAlert error={error} />
            {loading && <Spinner label="Cargando PQRS..." />}

            {!loading && !error && filtered.length === 0 && (
                <EmptyState icon="chat-left-text" title="Sin solicitudes" />
            )}

            {!loading && filtered.length > 0 && (
                <div className="table-responsive card-panel">
                    <table className="table mb-0">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Tipo</th>
                                <th>Asunto</th>
                                <th>Solicitante</th>
                                <th>Estado</th>
                                <th>Fecha</th>
                                <th className="text-end">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((item) => (
                                <tr key={item.id}>
                                    <td className="small">{item.id}</td>
                                    <td className="small">{TYPE_LABELS[item.type] || item.type}</td>
                                    <td className="small text-truncate" style={{ maxWidth: 220 }}>{item.subject || item.description}</td>
                                    <td className="small">
                                        {item.anonymous ? 'Anónimo' : (item.userName || '—')}
                                        <div className="text-muted">{item.anonymous ? item.contactEmail : item.userEmail}</div>
                                    </td>
                                    <td><StatusBadge status={item.status} /></td>
                                    <td className="small text-muted">{formatDate(item.createdAt)}</td>
                                    <td className="text-end">
                                        <div className="btn-group btn-group-sm">
                                            <button className="btn btn-outline-primary" type="button" onClick={() => setSelected(item)}>
                                                Ver
                                            </button>
                                            <button className="btn btn-outline-danger" type="button" onClick={() => remove(item)}>
                                                Eliminar
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {selected && (
                <div className="card-panel">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                        <h2 className="mb-0">Solicitud #{selected.id}</h2>
                        <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => setSelected(null)}>
                            Cerrar
                        </button>
                    </div>
                    <div className="row g-3">
                        <div className="col-lg-8">
                            <p className="mb-1">
                                <strong>{TYPE_LABELS[selected.type] || selected.type}</strong>
                                {selected.subject ? ` · ${selected.subject}` : ''}
                            </p>
                            <p className="small text-muted mb-1">
                                {selected.anonymous ? 'Anónimo' : selected.userName}
                                {selected.contactEmail ? ` · ${selected.contactEmail}` : ''}
                            </p>
                            <p className="mb-0">{selected.description}</p>
                        </div>
                        <div className="col-lg-4">
                            <label className="form-label">Estado</label>
                            <select className="form-select mb-2" value={selected.status} disabled={busy}
                                onChange={(e) => changeStatus(e.target.value)}>
                                <option value="abierto">Abierta</option>
                                <option value="en_revision">En revisión</option>
                                <option value="resuelto">Resuelta</option>
                                <option value="cerrado">Cerrada</option>
                            </select>
                            <div className="small text-muted">
                                Radicada el {formatDate(selected.createdAt)}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </Layout>
    );
}

/* ------------------------------------------------------------------ */
/* Usuarios                                                            */
/* ------------------------------------------------------------------ */
const EMPTY_USER = {
    name: '', lastName: '', email: '', role: 'CLIENTE', documentType: '',
    documentNumber: '', phone: '', password: '', status: true
};

export function Usuarios() {
    const { usuario } = useAuth();
    const { data, error, loading, reload } = useLoad(
        () => api.get('/users?limit=100&status=all').then((r) => r.items), []
    );

    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY_USER);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const users = data ?? [];

    const openNew = () => { setEditing({}); setForm({ ...EMPTY_USER }); setFormError(''); };
    const openEdit = (user) => {
        setEditing(user);
        setForm({
            name: user.name, lastName: user.lastName || '', email: user.email, role: user.role,
            documentType: user.documentType || '', documentNumber: user.documentNumber || '',
            phone: user.phone || '', password: '', status: user.status
        });
        setFormError('');
    };

    const save = async (event) => {
        event.preventDefault();
        setFormError('');
        setSaving(true);
        try {
            const payload = {
                name: form.name,
                lastName: form.lastName,
                email: form.email,
                role: form.role,
                documentType: form.documentType || undefined,
                documentNumber: form.documentNumber || undefined,
                phone: form.phone || undefined
            };
            if (form.password) payload.password = form.password;

            if (editing?.id) {
                await api.put(`/users/${editing.id}`, payload);
                toast('success', 'Usuario actualizado.');
            } else {
                await api.post('/users', payload);
                toast('success', 'Usuario creado.');
            }
            setEditing(null);
            reload();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const toggleStatus = async (user) => {
        const next = !user.status;
        if (!next && !(await confirmAction('Bloquear usuario', `¿Bloquear a ${user.email}?`))) return;
        try {
            await api.patch(`/users/${user.id}/status`, { status: next });
            toast('success', next ? 'Usuario activado.' : 'Usuario bloqueado.');
            reload();
        } catch (err) {
            toast('error', err.message);
        }
    };

    const remove = async (user) => {
        if (!(await confirmAction('Eliminar usuario', `¿Desactivar a ${user.email}?`))) return;
        try {
            await api.delete(`/users/${user.id}`);
            toast('success', 'Usuario desactivado.');
            reload();
        } catch (err) {
            toast('error', err.message);
        }
    };

    return (
        <Layout title="Usuarios" subtitle="Gestiona las cuentas y roles del sistema.">
            <div className="toolbar">
                <button className="btn btn-primary ms-auto" type="button" onClick={openNew}>
                    <i className="bi bi-person-plus" /> Nuevo usuario
                </button>
            </div>

            {editing && (
                <div className="card-panel">
                    <h2>{editing.id ? 'Editar usuario' : 'Nuevo usuario'}</h2>
                    <form className="row g-2" onSubmit={save}>
                        {formError && <div className="col-12"><div className="alert alert-danger py-2 mb-0">{formError}</div></div>}
                        <div className="col-sm-4">
                            <label className="form-label">Nombre</label>
                            <input className="form-control" required maxLength={80} value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })} />
                        </div>
                        <div className="col-sm-4">
                            <label className="form-label">Apellido</label>
                            <input className="form-control" maxLength={80} value={form.lastName}
                                onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
                        </div>
                        <div className="col-sm-4">
                            <label className="form-label">Rol</label>
                            <select className="form-select" value={form.role}
                                onChange={(e) => setForm({ ...form, role: e.target.value })}>
                                {Object.entries(ROLE_LABELS).map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-sm-6">
                            <label className="form-label">Correo</label>
                            <input type="email" className="form-control" required value={form.email}
                                onChange={(e) => setForm({ ...form, email: e.target.value })} />
                        </div>
                        <div className="col-sm-3">
                            <label className="form-label">Tipo de documento</label>
                            <select className="form-select" value={form.documentType}
                                onChange={(e) => setForm({ ...form, documentType: e.target.value })}>
                                <option value="">Sin definir</option>
                                <option value="CC">CC</option>
                                <option value="CE">CE</option>
                                <option value="NIT">NIT</option>
                                <option value="PAS">PAS</option>
                            </select>
                        </div>
                        <div className="col-sm-3">
                            <label className="form-label">Número de documento</label>
                            <input className="form-control" maxLength={30} value={form.documentNumber}
                                onChange={(e) => setForm({ ...form, documentNumber: e.target.value })} />
                        </div>
                        <div className="col-sm-4">
                            <label className="form-label">Teléfono</label>
                            <input className="form-control" maxLength={20} value={form.phone}
                                onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                        </div>
                        <div className="col-sm-4">
                            <label className="form-label">
                                Contraseña {editing.id ? '(dejar vacío para conservar)' : ''}
                            </label>
                            <input type="password" className="form-control" minLength={8}
                                required={!editing.id} value={form.password}
                                onChange={(e) => setForm({ ...form, password: e.target.value })} />
                        </div>
                        <div className="col-12 d-flex gap-2">
                            <button className="btn btn-primary" disabled={saving}>
                                {saving ? 'Guardando...' : 'Guardar'}
                            </button>
                            <button className="btn btn-outline-secondary" type="button" onClick={() => setEditing(null)}>
                                Cancelar
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <ErrorAlert error={error} />
            {loading && <Spinner label="Cargando usuarios..." />}

            {!loading && !error && users.length === 0 && (
                <EmptyState icon="people" title="Sin usuarios" />
            )}

            {!loading && users.length > 0 && (
                <div className="table-responsive card-panel">
                    <table className="table mb-0">
                        <thead>
                            <tr>
                                <th>Usuario</th>
                                <th>Rol</th>
                                <th>Documento</th>
                                <th>Teléfono</th>
                                <th>Estado</th>
                                <th className="text-end">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((user) => (
                                <tr key={user.id}>
                                    <td className="small">
                                        <strong>{user.name} {user.lastName}</strong>
                                        <div className="text-muted">{user.email}</div>
                                    </td>
                                    <td className="small">{ROLE_LABELS[user.role] || user.role}</td>
                                    <td className="small">{user.documentType} {user.documentNumber}</td>
                                    <td className="small">{user.phone || '—'}</td>
                                    <td>
                                        <span className={`badge text-bg-${user.status ? 'success' : 'secondary'}`}>
                                            {user.status ? 'Activo' : 'Bloqueado'}
                                        </span>
                                    </td>
                                    <td className="text-end">
                                        <div className="btn-group btn-group-sm">
                                            <button className="btn btn-outline-secondary" type="button" onClick={() => openEdit(user)}>
                                                Editar
                                            </button>
                                            <button className="btn btn-outline-warning" type="button" onClick={() => toggleStatus(user)}>
                                                {user.status ? 'Bloquear' : 'Activar'}
                                            </button>
                                            {user.id !== usuario.id && (
                                                <button className="btn btn-outline-danger" type="button" onClick={() => remove(user)}>
                                                    Eliminar
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Layout>
    );
}

/* ------------------------------------------------------------------ */
/* Perfil                                                              */
/* ------------------------------------------------------------------ */
export function Perfil() {
    return (
        <Layout title="Mi perfil" subtitle="Administra tus datos y tu contraseña.">
            <ProfileForm />
        </Layout>
    );
}
