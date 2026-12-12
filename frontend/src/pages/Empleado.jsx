import { Link } from 'react-router-dom';

import Layout from '../components/Layout';
import { ErrorAlert, Spinner, StatusBadge, formatDate, money, useLoad } from '../components/ui';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function PanelEmpleado() {
    const { usuario } = useAuth();
    const isEmpleado = usuario.role === 'EMPLEADO';

    const { data, error, loading } = useLoad(async () => {
        const [orders, products] = await Promise.all([
            api.get('/orders?limit=100&status=all'),
            api.get('/products?limit=100&status=all&kind=TERMINADO')
        ]);
        const pqrs = isEmpleado
            ? (await api.get('/pqrs?limit=100')).items
            : [];
        return {
            orders: orders.items,
            products: products.items,
            pqrs
        };
    }, [isEmpleado]);

    if (loading) {
        return (
            <Layout title="Panel de trabajo" subtitle="Resumen operativo del día.">
                <Spinner label="Cargando panel..." />
            </Layout>
        );
    }

    const orders = data?.orders ?? [];
    const products = data?.products ?? [];
    const pqrs = data?.pqrs ?? [];

    const pending = orders.filter((o) => o.status === 'PENDIENTE');
    const preparing = orders.filter((o) => ['CONFIRMADO', 'EN_PREPARACION'].includes(o.status));
    const lowStock = products.filter((p) => p.stock <= p.minStock);
    const openPqrs = pqrs.filter((p) => ['abierto', 'en_revision'].includes(p.status));

    return (
        <Layout title="Panel de trabajo" subtitle={`Hola ${usuario.name}, este es el resumen operativo.`}>
            <ErrorAlert error={error} />

            <div className="stat-grid">
                <div className="stat"><i className="bi bi-hourglass-split" /><span>Pedidos pendientes</span><strong>{pending.length}</strong></div>
                <div className="stat"><i className="bi bi-box-seam" /><span>En preparación</span><strong>{preparing.length}</strong></div>
                <div className="stat"><i className="bi bi-exclamation-triangle" /><span>Stock bajo</span><strong>{lowStock.length}</strong></div>
                {isEmpleado && (
                    <div className="stat"><i className="bi bi-chat-left-text" /><span>PQRS abiertas</span><strong>{openPqrs.length}</strong></div>
                )}
            </div>

            <div className="row g-3">
                <div className="col-lg-7">
                    <div className="card-panel h-100">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <h2 className="mb-0">Pedidos recientes</h2>
                            <Link className="btn btn-outline-primary btn-sm" to="/pedidos-admin">Gestionar pedidos</Link>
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
                                            <th>Fecha</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {orders.slice(0, 6).map((order) => (
                                            <tr key={order.id}>
                                                <td>{order.code}</td>
                                                <td>{order.userName}</td>
                                                <td><StatusBadge status={order.status} /></td>
                                                <td className="text-end">{money(order.total)}</td>
                                                <td className="small text-muted">{formatDate(order.createdAt)}</td>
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
                            <h2 className="mb-0">Stock bajo</h2>
                            <Link className="btn btn-outline-primary btn-sm" to="/inventario">Inventario</Link>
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

                    {isEmpleado && (
                        <div className="card-panel mb-0">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                                <h2 className="mb-0">PQRS abiertas</h2>
                                <Link className="btn btn-outline-primary btn-sm" to="/pqrs-admin">Bandeja PQRS</Link>
                            </div>
                            {openPqrs.length === 0 && <p className="text-muted small mb-0">No hay solicitudes pendientes.</p>}
                            <ul className="list-unstyled mb-0">
                                {openPqrs.slice(0, 5).map((item) => (
                                    <li key={item.id} className="d-flex justify-content-between border-bottom py-1">
                                        <span className="small text-truncate me-2">{item.subject || item.description}</span>
                                        <StatusBadge status={item.status} />
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            </div>
        </Layout>
    );
}
