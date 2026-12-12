import { query, queryOne, insert } from '../config/db.js';
import { asyncHandler } from '../utils/async-handler.js';
import { badRequest, notFound } from '../utils/http-error.js';
import { cleanText } from '../utils/validation.js';
import { parsePagination, paginated } from '../utils/pagination.js';
import { mapSupplier } from '../utils/mappers.js';
import { logAudit } from '../utils/audit.js';

function parseId(value) {
    const id = Number.parseInt(value, 10);
    if (!Number.isInteger(id) || id <= 0) throw badRequest('Identificador inválido.');
    return id;
}

function normalizeMaterials(value) {
    const list = Array.isArray(value) ? value : String(value ?? '').split(',');
    return list.map((item) => String(item).trim()).filter(Boolean).slice(0, 20);
}

function validatePayload(body, { partial = false } = {}) {
    const errors = {};
    const data = {};

    if (!partial || body.name !== undefined) {
        const name = cleanText(body.name, 100);
        if (!name) errors.name = 'El nombre es obligatorio.';
        data.name = name;
    }
    if (!partial || body.phone !== undefined) {
        const phone = cleanText(body.phone, 20);
        if (!/^[+0-9 ()-]{7,20}$/.test(phone)) errors.phone = 'El teléfono no es válido.';
        data.phone = phone;
    }
    if (!partial || body.address !== undefined) {
        const address = cleanText(body.address, 150);
        if (!address) errors.address = 'La dirección es obligatoria.';
        data.address = address;
    }

    if (body.nit !== undefined) data.nit = cleanText(body.nit, 25) || null;
    if (body.contactName !== undefined) data.contactName = cleanText(body.contactName, 80) || null;
    if (body.email !== undefined) data.email = cleanText(body.email, 150) || null;
    if (body.notes !== undefined) data.notes = cleanText(body.notes, 300) || null;
    if (body.suppliedMaterials !== undefined) data.suppliedMaterials = normalizeMaterials(body.suppliedMaterials);

    return { errors, data };
}

/** GET /api/suppliers */
export const listSuppliers = asyncHandler(async (req, res) => {
    const { page, limit, offset } = parsePagination(req.query);
    const where = [];
    const params = [];

    if (req.query.status !== 'all') {
        where.push('status = ?');
        params.push(req.query.status === 'false' ? 0 : 1);
    }
    if (req.query.search) {
        const like = `%${String(req.query.search).trim()}%`;
        where.push('(name LIKE ? OR nit LIKE ? OR contact_name LIKE ? OR email LIKE ?)');
        params.push(like, like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const totalRow = await queryOne(`SELECT COUNT(*) AS total FROM suppliers ${whereSql}`, params);
    const rows = await query(
        `SELECT * FROM suppliers ${whereSql} ORDER BY id DESC LIMIT ${limit} OFFSET ${offset}`,
        params
    );

    res.json(paginated(rows.map(mapSupplier), Number(totalRow.total), { page, limit }));
});

/** GET /api/suppliers/:id */
export const getSupplier = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const row = await queryOne('SELECT * FROM suppliers WHERE id = ? LIMIT 1', [id]);
    if (!row) throw notFound('Proveedor no encontrado.');
    res.json({ data: mapSupplier(row) });
});

/** POST /api/suppliers */
export const createSupplier = asyncHandler(async (req, res) => {
    const { errors, data } = validatePayload(req.body ?? {});
    if (Object.keys(errors).length) throw badRequest('Revisa los datos del proveedor.', errors);

    const id = await insert(
        `INSERT INTO suppliers (name, nit, contact_name, phone, email, address, supplied_materials, notes, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [data.name, data.nit ?? null, data.contactName ?? null, data.phone,
            data.email ?? null, data.address, JSON.stringify(data.suppliedMaterials ?? []), data.notes ?? null]
    );

    const row = await queryOne('SELECT * FROM suppliers WHERE id = ? LIMIT 1', [id]);
    logAudit(req, 'CREAR_PROVEEDOR', 'suppliers', id, { name: data.name });
    res.status(201).json({ data: mapSupplier(row) });
});

/** PUT /api/suppliers/:id */
export const updateSupplier = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await queryOne('SELECT * FROM suppliers WHERE id = ? LIMIT 1', [id]);
    if (!current) throw notFound('Proveedor no encontrado.');

    const { errors, data } = validatePayload(req.body ?? {}, { partial: true });
    if (Object.keys(errors).length) throw badRequest('Revisa los datos del proveedor.', errors);

    const currentMaterials = (() => {
        try { return JSON.parse(current.supplied_materials || '[]'); } catch { return []; }
    })();

    await query(
        `UPDATE suppliers SET name = ?, nit = ?, contact_name = ?, phone = ?, email = ?,
            address = ?, supplied_materials = ?, notes = ? WHERE id = ?`,
        [
            data.name ?? current.name,
            data.nit !== undefined ? data.nit : current.nit,
            data.contactName !== undefined ? data.contactName : current.contact_name,
            data.phone ?? current.phone,
            data.email !== undefined ? data.email : current.email,
            data.address ?? current.address,
            JSON.stringify(data.suppliedMaterials ?? currentMaterials),
            data.notes !== undefined ? data.notes : current.notes,
            id
        ]
    );

    const row = await queryOne('SELECT * FROM suppliers WHERE id = ? LIMIT 1', [id]);
    logAudit(req, 'ACTUALIZAR_PROVEEDOR', 'suppliers', id, null);
    res.json({ data: mapSupplier(row) });
});

/** PATCH /api/suppliers/:id/restore */
export const restoreSupplier = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const row = await queryOne('SELECT * FROM suppliers WHERE id = ? LIMIT 1', [id]);
    if (!row) throw notFound('Proveedor no encontrado.');

    await query('UPDATE suppliers SET status = 1 WHERE id = ?', [id]);
    logAudit(req, 'ACTIVAR_PROVEEDOR', 'suppliers', id, null);
    res.json({ data: mapSupplier({ ...row, status: 1 }) });
});

/** DELETE /api/suppliers/:id — baja lógica */
export const deleteSupplier = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const row = await queryOne('SELECT * FROM suppliers WHERE id = ? LIMIT 1', [id]);
    if (!row) throw notFound('Proveedor no encontrado.');

    await query('UPDATE suppliers SET status = 0 WHERE id = ?', [id]);
    logAudit(req, 'DESACTIVAR_PROVEEDOR', 'suppliers', id, null);
    res.json({ msg: 'Proveedor desactivado correctamente.' });
});
