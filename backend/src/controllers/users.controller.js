import { query, queryOne, insert } from '../config/db.js';
import { asyncHandler } from '../utils/async-handler.js';
import { badRequest, notFound, conflict } from '../utils/http-error.js';
import { hashPassword } from '../utils/password.js';
import { publicUser } from '../utils/jwt.js';
import { normalizeEmail, isEmail, isNonEmptyString, passwordError, cleanText, ROLES } from '../utils/validation.js';
import { parsePagination, paginated } from '../utils/pagination.js';
import { logAudit } from '../utils/audit.js';

const SELECT_FIELDS = `id, name, last_name, email, role, document_type, document_number,
    phone, status, created_at, updated_at`;

function parseId(value) {
    const id = Number.parseInt(value, 10);
    if (!Number.isInteger(id) || id <= 0) throw badRequest('Identificador inválido.');
    return id;
}

async function countActiveGerentes(excludeId = 0) {
    const row = await queryOne(
        "SELECT COUNT(*) AS total FROM users WHERE role = 'GERENTE_GENERAL' AND status = 1 AND id <> ?",
        [excludeId]
    );
    return Number(row.total);
}

function validateUserPayload(body, { partial = false } = {}) {
    const errors = {};
    const data = {};

    if (!partial || body.name !== undefined) {
        const name = cleanText(body.name, 80);
        if (!name) errors.name = 'El nombre es obligatorio.';
        data.name = name;
    }

    if (body.lastName !== undefined) data.lastName = cleanText(body.lastName, 80);

    if (!partial || body.email !== undefined) {
        const email = normalizeEmail(body.email);
        if (!isEmail(email)) errors.email = 'El correo no es válido.';
        data.email = email;
    }

    if (!partial || body.role !== undefined) {
        const role = cleanText(body.role, 30).toUpperCase();
        if (body.role !== undefined && body.role !== '' && !ROLES.includes(role)) {
            errors.role = `Rol inválido. Usa: ${ROLES.join(', ')}.`;
        }
        data.role = role || 'CLIENTE';
    }

    if (body.documentType !== undefined) data.documentType = cleanText(body.documentType, 10) || null;
    if (body.documentNumber !== undefined) data.documentNumber = cleanText(body.documentNumber, 30) || null;
    if (body.phone !== undefined) data.phone = cleanText(body.phone, 20) || null;

    if (!partial) {
        const passError = passwordError(body.password);
        if (passError) errors.password = passError;

        const role = data.role;
        if (role !== 'CLIENTE') {
            if (!data.documentType) errors.documentType = 'El tipo de documento es obligatorio para el personal.';
            if (!data.documentNumber) errors.documentNumber = 'El número de documento es obligatorio para el personal.';
        }
    } else if (body.password !== undefined) {
        const passError = passwordError(body.password);
        if (passError) errors.password = passError;
    }

    return { errors, data };
}

/** GET /api/users */
export const listUsers = asyncHandler(async (req, res) => {
    const { page, limit, offset } = parsePagination(req.query);
    const where = [];
    const params = [];

    const status = req.query.status;
    if (status !== 'all') {
        where.push('status = ?');
        params.push(status === 'false' ? 0 : 1);
    }

    if (req.query.role) {
        const role = String(req.query.role).toUpperCase();
        if (ROLES.includes(role)) {
            where.push('role = ?');
            params.push(role);
        }
    }

    if (req.query.search) {
        const like = `%${String(req.query.search).trim()}%`;
        where.push('(name LIKE ? OR last_name LIKE ? OR email LIKE ? OR document_number LIKE ?)');
        params.push(like, like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const totalRow = await queryOne(`SELECT COUNT(*) AS total FROM users ${whereSql}`, params);
    const rows = await query(
        `SELECT ${SELECT_FIELDS} FROM users ${whereSql} ORDER BY id DESC LIMIT ${limit} OFFSET ${offset}`,
        params
    );

    res.json(paginated(rows.map(publicUser), Number(totalRow.total), { page, limit }));
});

/** GET /api/users/:id */
export const getUser = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const user = await queryOne(`SELECT ${SELECT_FIELDS} FROM users WHERE id = ? LIMIT 1`, [id]);
    if (!user) throw notFound('Usuario no encontrado.');
    res.json({ data: publicUser(user) });
});

/** POST /api/users */
export const createUser = asyncHandler(async (req, res) => {
    const { errors, data } = validateUserPayload(req.body ?? {});
    if (Object.keys(errors).length) throw badRequest('Revisa los datos del usuario.', errors);

    const existing = await queryOne('SELECT id FROM users WHERE email = ? LIMIT 1', [data.email]);
    if (existing) throw conflict('Ya existe una cuenta con ese correo.');

    const passwordHash = await hashPassword(req.body.password);
    const id = await insert(
        `INSERT INTO users (name, last_name, email, password_hash, role,
            document_type, document_number, phone, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [data.name, data.lastName ?? '', data.email, passwordHash, data.role,
            data.documentType ?? null, data.documentNumber ?? null, data.phone ?? null]
    );

    const user = await queryOne(`SELECT ${SELECT_FIELDS} FROM users WHERE id = ? LIMIT 1`, [id]);
    logAudit(req, 'CREAR_USUARIO', 'users', id, { email: data.email, role: data.role });
    res.status(201).json({ data: publicUser(user) });
});

/** PUT /api/users/:id */
export const updateUser = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await queryOne('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
    if (!current) throw notFound('Usuario no encontrado.');

    const { errors, data } = validateUserPayload(req.body ?? {}, { partial: true });
    if (Object.keys(errors).length) throw badRequest('Revisa los datos del usuario.', errors);

    const nextRole = data.role ?? current.role;
    const nextStatus = req.body.status === undefined ? current.status : (req.body.status ? 1 : 0);

    if (current.role === 'GERENTE_GENERAL' && current.status &&
        (nextRole !== 'GERENTE_GENERAL' || !nextStatus)) {
        const others = await countActiveGerentes(current.id);
        if (others === 0) throw conflict('Debe existir al menos un gerente general activo.');
    }

    if (data.email && data.email !== current.email) {
        const existing = await queryOne('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1', [data.email, id]);
        if (existing) throw conflict('Ya existe una cuenta con ese correo.');
    }

    const passwordHash = req.body.password ? await hashPassword(req.body.password) : null;

    await query(
        `UPDATE users SET
            name = ?, last_name = ?, email = ?, role = ?, document_type = ?,
            document_number = ?, phone = ?, status = ?
            ${passwordHash ? ', password_hash = ?' : ''}
         WHERE id = ?`,
        [
            data.name ?? current.name,
            data.lastName ?? current.last_name,
            data.email ?? current.email,
            nextRole,
            data.documentType !== undefined ? data.documentType : current.document_type,
            data.documentNumber !== undefined ? data.documentNumber : current.document_number,
            data.phone !== undefined ? data.phone : current.phone,
            nextStatus,
            ...(passwordHash ? [passwordHash] : []),
            id
        ]
    );

    const user = await queryOne(`SELECT ${SELECT_FIELDS} FROM users WHERE id = ? LIMIT 1`, [id]);
    logAudit(req, 'ACTUALIZAR_USUARIO', 'users', id, { role: nextRole });
    res.json({ data: publicUser(user) });
});

/** PATCH /api/users/:id/status */
export const setUserStatus = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await queryOne('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
    if (!current) throw notFound('Usuario no encontrado.');

    const status = req.body?.status ? 1 : 0;

    if (!status && current.role === 'GERENTE_GENERAL') {
        const others = await countActiveGerentes(current.id);
        if (others === 0) throw conflict('Debe existir al menos un gerente general activo.');
    }

    await query('UPDATE users SET status = ? WHERE id = ?', [status, id]);
    logAudit(req, status ? 'ACTIVAR_USUARIO' : 'BLOQUEAR_USUARIO', 'users', id, null);
    res.json({ data: { id, status: Boolean(status) } });
});

/** DELETE /api/users/:id — baja lógica */
export const deleteUser = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await queryOne('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
    if (!current) throw notFound('Usuario no encontrado.');

    if (req.user.id === id) throw badRequest('No puedes eliminar tu propia cuenta.');

    if (current.role === 'GERENTE_GENERAL') {
        const others = await countActiveGerentes(current.id);
        if (others === 0) throw conflict('Debe existir al menos un gerente general activo.');
    }

    await query('UPDATE users SET status = 0 WHERE id = ?', [id]);
    logAudit(req, 'ELIMINAR_USUARIO', 'users', id, null);
    res.json({ msg: 'Usuario desactivado correctamente.' });
});
