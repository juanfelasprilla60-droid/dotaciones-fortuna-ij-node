import { useEffect, useState } from 'react';
import Swal from 'sweetalert2';

export const money = (value) => Number(value || 0).toLocaleString('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
});

export const formatDate = (value) => value
    ? new Date(value).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
    : '—';

export function Spinner({ label = 'Cargando...' }) {
    return (
        <div className="spinner-wrap">
            <div className="spinner-border text-primary" role="status" />
            <span>{label}</span>
        </div>
    );
}

export function ErrorAlert({ error }) {
    if (!error) return null;
    return <div className="alert alert-danger" role="alert">{error}</div>;
}

export function EmptyState({ icon = 'inbox', title = 'Sin registros', children }) {
    return (
        <div className="empty-state">
            <i className={`bi bi-${icon}`} />
            <h5>{title}</h5>
            {children && <div className="text-muted">{children}</div>}
        </div>
    );
}

const STATUS_TONES = {
    PENDIENTE: 'warning',
    CONFIRMADO: 'info',
    EN_PREPARACION: 'primary',
    ENVIADO: 'info',
    ENTREGADO: 'success',
    CANCELADO: 'danger',
    abierto: 'warning',
    en_revision: 'info',
    resuelto: 'success',
    cerrado: 'secondary'
};

const STATUS_LABELS = {
    PENDIENTE: 'Pendiente',
    CONFIRMADO: 'Confirmado',
    EN_PREPARACION: 'En preparación',
    ENVIADO: 'Enviado',
    ENTREGADO: 'Entregado',
    CANCELADO: 'Cancelado',
    abierto: 'Abierta',
    en_revision: 'En revisión',
    resuelto: 'Resuelta',
    cerrado: 'Cerrada'
};

export function StatusBadge({ status }) {
    return (
        <span className={`badge text-bg-${STATUS_TONES[status] || 'secondary'}`}>
            {STATUS_LABELS[status] || status}
        </span>
    );
}

export const toast = (icon, title) => Swal.fire({
    toast: true,
    position: 'top-end',
    icon,
    title,
    showConfirmButton: false,
    timer: 2200,
    timerProgressBar: true
});

export const confirmAction = async (title, text) => (await Swal.fire({
    icon: 'warning',
    title,
    text,
    showCancelButton: true,
    confirmButtonText: 'Confirmar',
    cancelButtonText: 'Cancelar'
})).isConfirmed;

/** Hook simple de carga con recarga manual. */
export function useLoad(loader, deps = []) {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [tick, setTick] = useState(0);

    useEffect(() => {
        let active = true;
        setLoading(true);
        Promise.resolve()
            .then(loader)
            .then((value) => {
                if (!active) return;
                setData(value);
                setError('');
            })
            .catch((err) => {
                if (active) setError(err.message || 'Error al cargar los datos.');
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [...deps, tick]);

    return { data, error, loading, reload: () => setTick((value) => value + 1), setData };
}
