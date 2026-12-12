import { query, queryOne, insert } from '../config/db.js';
import { asyncHandler } from '../utils/async-handler.js';
import { badRequest, notFound, forbidden, unauthorized } from '../utils/http-error.js';
import { cleanText, isEmail, normalizeEmail } from '../utils/validation.js';
import { parsePagination, paginated } from '../utils/pagination.js';
import { logAudit } from '../utils/audit.js';

const TYPES = ['peticion', 'queja', 'reclamo', 'sugerencia'];
const STATUSES = ['abierto', 'en_revision', 'resuelto', 'cerrado'];
const PQRS_STAFF = ['GERENTE_GENERAL', 'EMPLEADO'];

function parseId(value) {
    const id = Number.parseInt(value, 10);
    if (!Number.isInteger(id) || id <= 0) throw badRequest('Identificador inválido.');
    return id;
}

function mapPqrs(row) {
    return {
        id: row.id,
        userId: row.user_id,
        userName: row.user_name ?? null,
        userEmail: row.user_email ?? null,
        anonymous: Boolean(row.anonymous),
        type: row.type,
        subject: row.subject,
        description: row.description,
        attachment: row.attachment,
        status: row.status,
        contactEmail: row.contact_email,
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

const SELECT = `SELECT p.*, u.name AS user_name, u.email AS user_email
    FROM pqrs p LEFT JOIN users u ON u.id = p.user_id`;

function validatePayload(body, { partial = false } = {}) {
    const errors = {};
    const data = {};

    if (!partial || body.type !== undefined) {
        const type = String(body.type ?? '').toLowerCase();
        if (!TYPES.includes(type)) errors.type = `Tipo inválido. Usa: ${TYPES.join(', ')}.`;
        data.type = type;
    }
    if (!partial || body.description !== undefined) {
        const description = cleanText(body.description, 2000);
        if (description.length < 10) errors.description = 'La descripción debe tener al menos 10 caracteres.';
        data.description = description;
    }
    if (body.subject !== undefined) data.subject = cleanText(body.subject, 150) || null;
    if (body.attachment !== undefined) data.attachment = cleanText(body.attachment, 500) || null;

    return { errors, data };
}

/** POST /api/pqrs — permite radicar de forma anónima o autenticada. */
export const createPqrs = asyncHandler(async (req, res) => {
    const anonymous = Boolean(req.body?.anonymous);
    if (!anonymous && !req.user) throw unauthorized('Inicia sesión o marca la solicitud como anónima.');

    const { errors, data } = validatePayload(req.body ?? {});
    if (Object.keys(errors).length) throw badRequest('Revisa los datos de la solicitud.', errors);

    let contactEmail = null;
    if (req.body?.contactEmail) {
        contactEmail = normalizeEmail(req.body.contactEmail);
        if (!isEmail(contactEmail)) throw badRequest('El correo de contacto no es válido.');
    }

    const id = await insert(
        `INSERT INTO pqrs (user_id, anonymous, type, subject, description, attachment, status, contact_email)
         VALUES (?, ?, ?, ?, ?, ?, 'abierto', ?)`,
        [anonymous ? null : req.user.id, anonymous ? 1 : 0, data.type,
            data.subject ?? null, data.description, data.attachment ?? null, contactEmail]
    );

    const row = await queryOne(`${SELECT} WHERE p.id = ? LIMIT 1`, [id]);
    logAudit(req, 'RADICAR_PQRS', 'pqrs', id, { type: data.type, anonymous });
    res.status(201).json({ data: mapPqrs(row) });
});

/** GET /api/pqrs/my */
export const listMyPqrs = asyncHandler(async (req, res) => {
    const rows = await query(
        `${SELECT} WHERE p.user_id = ? ORDER BY p.id DESC`,
        [req.user.id]
    );
    res.json({ items: rows.map(mapPqrs), total: rows.length, page: 1, limit: rows.length, pages: 1 });
});

/** GET /api/pqrs — bandeja de PQRS para el personal. */
export const listPqrs = asyncHandler(async (req, res) => {
    if (!PQRS_STAFF.includes(req.user.role)) throw forbidden();

    const { page, limit, offset } = parsePagination(req.query);
    const where = [];
    const params = [];

    if (req.query.status) {
        const status = String(req.query.status).toLowerCase();
        if (STATUSES.includes(status)) {
            where.push('p.status = ?');
            params.push(status);
        }
    }
    if (req.query.type) {
        const type = String(req.query.type).toLowerCase();
        if (TYPES.includes(type)) {
            where.push('p.type = ?');
            params.push(type);
        }
    }
    if (req.query.search) {
        const like = `%${String(req.query.search).trim()}%`;
        where.push('(p.subject LIKE ? OR p.description LIKE ? OR u.email LIKE ? OR p.contact_email LIKE ?)');
        params.push(like, like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const totalRow = await queryOne(`SELECT COUNT(*) AS total FROM pqrs p LEFT JOIN users u ON u.id = p.user_id ${whereSql}`, params);
    const rows = await query(
        `${SELECT} ${whereSql} ORDER BY p.id DESC LIMIT ${limit} OFFSET ${offset}`,
        params
    );

    res.json(paginated(rows.map(mapPqrs), Number(totalRow.total), { page, limit }));
});

/** GET /api/pqrs/:id */
export const getPqrs = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const row = await queryOne(`${SELECT} WHERE p.id = ? LIMIT 1`, [id]);
    if (!row) throw notFound('Solicitud no encontrada.');

    const staff = PQRS_STAFF.includes(req.user.role);
    if (!staff && row.user_id !== req.user.id) throw forbidden();

    res.json({ data: mapPqrs(row) });
});

/** PATCH /api/pqrs/my/:id — el dueño edita su solicitud abierta. */
export const updateMyPqrs = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await queryOne('SELECT * FROM pqrs WHERE id = ? LIMIT 1', [id]);
    if (!current) throw notFound('Solicitud no encontrada.');
    if (current.user_id !== req.user.id || current.anonymous) throw forbidden();
    if (!['abierto', 'en_revision'].includes(current.status)) {
        throw badRequest('Solo puedes editar solicitudes abiertas o en revisión.');
    }

    const { errors, data } = validatePayload(req.body ?? {}, { partial: true });
    if (Object.keys(errors).length) throw badRequest('Revisa los datos de la solicitud.', errors);

    await query(
        'UPDATE pqrs SET type = ?, subject = ?, description = ?, attachment = ? WHERE id = ?',
        [data.type ?? current.type, data.subject !== undefined ? data.subject : current.subject,
            data.description ?? current.description,
            data.attachment !== undefined ? data.attachment : current.attachment, id]
    );

    const row = await queryOne(`${SELECT} WHERE p.id = ? LIMIT 1`, [id]);
    logAudit(req, 'ACTUALIZAR_PQRS', 'pqrs', id, null);
    res.json({ data: mapPqrs(row) });
});

/** PATCH /api/pqrs/:id — el personal cambia el estado. */
export const updatePqrsStatus = asyncHandler(async (req, res) => {
    if (!PQRS_STAFF.includes(req.user.role)) throw forbidden();

    const id = parseId(req.params.id);
    const status = String(req.body?.status ?? '').toLowerCase();
    if (!STATUSES.includes(status)) throw badRequest(`Estado inválido. Usa: ${STATUSES.join(', ')}.`);

    const current = await queryOne('SELECT * FROM pqrs WHERE id = ? LIMIT 1', [id]);
    if (!current) throw notFound('Solicitud no encontrada.');

    await query('UPDATE pqrs SET status = ? WHERE id = ?', [status, id]);
    const row = await queryOne(`${SELECT} WHERE p.id = ? LIMIT 1`, [id]);
    logAudit(req, 'CAMBIAR_ESTADO_PQRS', 'pqrs', id, { status });
    res.json({ data: mapPqrs(row) });
});

/** DELETE /api/pqrs/my/:id — el dueño elimina su solicitud abierta. */
export const deleteMyPqrs = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await queryOne('SELECT * FROM pqrs WHERE id = ? LIMIT 1', [id]);
    if (!current) throw notFound('Solicitud no encontrada.');
    if (current.user_id !== req.user.id || current.anonymous) throw forbidden();
    if (current.status !== 'abierto') throw badRequest('Solo puedes eliminar solicitudes abiertas.');

    await query('DELETE FROM pqrs WHERE id = ?', [id]);
    logAudit(req, 'ELIMINAR_PQRS', 'pqrs', id, null);
    res.json({ msg: 'Solicitud eliminada correctamente.' });
});

/** DELETE /api/pqrs/:id — el personal elimina cualquier solicitud. */
export const deletePqrs = asyncHandler(async (req, res) => {
    if (!PQRS_STAFF.includes(req.user.role)) throw forbidden();

    const id = parseId(req.params.id);
    const current = await queryOne('SELECT * FROM pqrs WHERE id = ? LIMIT 1', [id]);
    if (!current) throw notFound('Solicitud no encontrada.');

    await query('DELETE FROM pqrs WHERE id = ?', [id]);
    logAudit(req, 'ELIMINAR_PQRS', 'pqrs', id, null);
    res.json({ msg: 'Solicitud eliminada correctamente.' });
});
