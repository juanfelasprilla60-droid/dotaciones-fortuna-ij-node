import { query } from '../config/db.js';

/** Registra un evento de auditoría sin bloquear la respuesta. */
export function logAudit(req, action, entity, entityId, detail) {
    query(
        'INSERT INTO audit_events (user_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)',
        [
            req.user?.id ?? null,
            action,
            entity ?? null,
            entityId != null ? String(entityId) : null,
            detail ? JSON.stringify(detail) : null
        ]
    ).catch(() => { /* la auditoría nunca debe romper la petición */ });
}
