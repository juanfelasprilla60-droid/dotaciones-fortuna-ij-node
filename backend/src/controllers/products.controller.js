import { query, queryOne, transaction } from '../config/db.js';
import { asyncHandler } from '../utils/async-handler.js';
import { badRequest, notFound } from '../utils/http-error.js';
import { cleanText } from '../utils/validation.js';
import { parsePagination, paginated } from '../utils/pagination.js';
import { mapProduct, mapPublicProduct } from '../utils/mappers.js';
import { logAudit } from '../utils/audit.js';

const STAFF = ['GERENTE_GENERAL', 'ADMIN_INVENTARIO', 'EMPLEADO'];
const KINDS = ['TERMINADO', 'MATERIAL'];

function parseId(value) {
    const id = Number.parseInt(value, 10);
    if (!Number.isInteger(id) || id <= 0) throw badRequest('Identificador inválido.');
    return id;
}

function number(value, field, errors, fallback = 0) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
        errors[field] = 'Debe ser un número mayor o igual a cero.';
        return fallback;
    }
    return parsed;
}

function validatePayload(body, { partial = false } = {}) {
    const errors = {};
    const data = {};

    if (!partial || body.code !== undefined) {
        const code = cleanText(body.code, 30).toUpperCase();
        if (!code) errors.code = 'El código es obligatorio.';
        data.code = code;
    }
    if (!partial || body.name !== undefined) {
        const name = cleanText(body.name, 100);
        if (!name) errors.name = 'El nombre es obligatorio.';
        data.name = name;
    }
    if (!partial || body.kind !== undefined) {
        const kind = String(body.kind ?? '').toUpperCase();
        if (!KINDS.includes(kind)) errors.kind = 'El tipo debe ser TERMINADO o MATERIAL.';
        data.kind = kind;
    }

    if (body.description !== undefined) data.description = cleanText(body.description, 400) || null;
    if (body.category !== undefined) data.category = cleanText(body.category, 40) || 'OTROS';
    if (body.material !== undefined) data.material = cleanText(body.material, 80) || null;
    if (body.color !== undefined) data.color = cleanText(body.color, 50) || null;
    if (body.size !== undefined) data.size = cleanText(body.size, 20) || 'N/A';
    if (body.unit !== undefined) data.unit = cleanText(body.unit, 20) || 'UNIDAD';
    if (body.image !== undefined) data.image = cleanText(body.image, 255) || null;
    if (body.location !== undefined) data.location = cleanText(body.location, 80) || null;
    if (body.supplierId !== undefined) {
        data.supplierId = body.supplierId === null || body.supplierId === '' ? null : Number(body.supplierId) || null;
    }

    if (!partial || body.stock !== undefined) data.stock = number(body.stock ?? 0, 'stock', errors);
    if (!partial || body.minStock !== undefined) data.minStock = number(body.minStock ?? 5, 'minStock', errors, 5);
    if (!partial || body.unitPrice !== undefined) data.unitPrice = number(body.unitPrice ?? 0, 'unitPrice', errors);
    if (!partial || body.salePrice !== undefined) data.salePrice = number(body.salePrice ?? 0, 'salePrice', errors);

    return { errors, data };
}

/** GET /api/products — catálogo público o listado interno según el rol. */
export const listProducts = asyncHandler(async (req, res) => {
    const staff = req.user && STAFF.includes(req.user.role);
    const { page, limit, offset } = parsePagination(req.query, staff ? 50 : 12);
    const where = [];
    const params = [];

    if (!staff) {
        where.push("p.kind = 'TERMINADO'", 'p.status = 1', 'p.sale_price > 0');
    } else {
        if (req.query.kind) {
            const kind = String(req.query.kind).toUpperCase();
            if (KINDS.includes(kind)) {
                where.push('p.kind = ?');
                params.push(kind);
            }
        }
        if (req.query.status !== undefined && req.query.status !== 'all') {
            where.push('p.status = ?');
            params.push(req.query.status === 'false' ? 0 : 1);
        }
    }

    if (req.query.category) {
        where.push('p.category = ?');
        params.push(String(req.query.category));
    }
    if (req.query.search) {
        const like = `%${String(req.query.search).trim()}%`;
        where.push('(p.name LIKE ? OR p.code LIKE ? OR p.material LIKE ? OR p.color LIKE ? OR p.category LIKE ?)');
        params.push(like, like, like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const totalRow = await queryOne(`SELECT COUNT(*) AS total FROM products p ${whereSql}`, params);
    const rows = await query(
        `SELECT p.*, JSON_OBJECT('id', s.id, 'name', s.name) AS supplier_json
         FROM products p
         LEFT JOIN suppliers s ON s.id = p.supplier_id
         ${whereSql}
         ORDER BY p.id DESC
         LIMIT ${limit} OFFSET ${offset}`,
        params
    );

    const items = rows.map(staff ? mapProduct : mapPublicProduct);
    res.json(paginated(items, Number(totalRow.total), { page, limit }));
});

/** GET /api/products/:id */
export const getProduct = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const staff = req.user && STAFF.includes(req.user.role);

    const row = await queryOne(
        `SELECT p.*, JSON_OBJECT('id', s.id, 'name', s.name) AS supplier_json
         FROM products p
         LEFT JOIN suppliers s ON s.id = p.supplier_id
         WHERE p.id = ? LIMIT 1`,
        [id]
    );

    if (!row) throw notFound('Producto no encontrado.');
    if (!staff && (row.kind !== 'TERMINADO' || !row.status || Number(row.sale_price) <= 0)) {
        throw notFound('Producto no encontrado.');
    }

    res.json({ data: staff ? mapProduct(row) : mapPublicProduct(row) });
});

/** POST /api/products */
export const createProduct = asyncHandler(async (req, res) => {
    const { errors, data } = validatePayload(req.body ?? {});
    if (Object.keys(errors).length) throw badRequest('Revisa los datos del producto.', errors);

    if (data.supplierId) {
        const supplier = await queryOne('SELECT id FROM suppliers WHERE id = ? LIMIT 1', [data.supplierId]);
        if (!supplier) throw badRequest('El proveedor indicado no existe.');
    }

    const productId = await transaction(async (connection) => {
        const [result] = await connection.execute(
            `INSERT INTO products (code, name, description, category, material, color, size, unit, kind,
                stock, min_stock, unit_cost, sale_price, image, location, supplier_id, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
            [data.code, data.name, data.description ?? null, data.category ?? 'OTROS',
                data.material ?? null, data.color ?? null, data.size ?? 'N/A', data.unit ?? 'UNIDAD',
                data.kind, data.stock ?? 0, data.minStock ?? 5, data.unitPrice ?? 0,
                data.salePrice ?? 0, data.image ?? null, data.location ?? null, data.supplierId ?? null]
        );

        const id = result.insertId;
        if ((data.stock ?? 0) > 0) {
            await connection.execute(
                `INSERT INTO inventory_movements
                    (product_id, type, quantity, stock_after, unit_cost, reason, supplier_id, user_id)
                 VALUES (?, 'ENTRADA', ?, ?, ?, 'Stock inicial', ?, ?)`,
                [id, data.stock, data.stock, data.unitPrice ?? 0, data.supplierId ?? null, req.user.id]
            );
        }
        return id;
    });

    const row = await queryOne(
        `SELECT p.*, JSON_OBJECT('id', s.id, 'name', s.name) AS supplier_json
         FROM products p LEFT JOIN suppliers s ON s.id = p.supplier_id
         WHERE p.id = ? LIMIT 1`,
        [productId]
    );

    logAudit(req, 'CREAR_PRODUCTO', 'products', productId, { code: data.code });
    res.status(201).json({ data: mapProduct(row) });
});

/** PUT /api/products/:id — no modifica el stock (usar inventario). */
export const updateProduct = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await queryOne('SELECT * FROM products WHERE id = ? LIMIT 1', [id]);
    if (!current) throw notFound('Producto no encontrado.');

    const { errors, data } = validatePayload(req.body ?? {}, { partial: true });
    if (Object.keys(errors).length) throw badRequest('Revisa los datos del producto.', errors);

    if (data.supplierId) {
        const supplier = await queryOne('SELECT id FROM suppliers WHERE id = ? LIMIT 1', [data.supplierId]);
        if (!supplier) throw badRequest('El proveedor indicado no existe.');
    }

    await query(
        `UPDATE products SET code = ?, name = ?, description = ?, category = ?, material = ?,
            color = ?, size = ?, unit = ?, kind = ?, min_stock = ?, unit_cost = ?, sale_price = ?,
            image = ?, location = ?, supplier_id = ?
         WHERE id = ?`,
        [
            data.code ?? current.code,
            data.name ?? current.name,
            data.description !== undefined ? data.description : current.description,
            data.category ?? current.category,
            data.material !== undefined ? data.material : current.material,
            data.color !== undefined ? data.color : current.color,
            data.size ?? current.size,
            data.unit ?? current.unit,
            data.kind ?? current.kind,
            data.minStock ?? current.min_stock,
            data.unitPrice ?? current.unit_cost,
            data.salePrice ?? current.sale_price,
            data.image !== undefined ? data.image : current.image,
            data.location !== undefined ? data.location : current.location,
            data.supplierId !== undefined ? data.supplierId : current.supplier_id,
            id
        ]
    );

    const row = await queryOne(
        `SELECT p.*, JSON_OBJECT('id', s.id, 'name', s.name) AS supplier_json
         FROM products p LEFT JOIN suppliers s ON s.id = p.supplier_id
         WHERE p.id = ? LIMIT 1`,
        [id]
    );

    logAudit(req, 'ACTUALIZAR_PRODUCTO', 'products', id, null);
    res.json({ data: mapProduct(row) });
});

/** PATCH /api/products/:id/restore */
export const restoreProduct = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const row = await queryOne('SELECT * FROM products WHERE id = ? LIMIT 1', [id]);
    if (!row) throw notFound('Producto no encontrado.');

    await query('UPDATE products SET status = 1 WHERE id = ?', [id]);
    logAudit(req, 'ACTIVAR_PRODUCTO', 'products', id, null);
    res.json({ data: mapProduct({ ...row, status: 1 }) });
});

/** DELETE /api/products/:id — baja lógica */
export const deleteProduct = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const row = await queryOne('SELECT * FROM products WHERE id = ? LIMIT 1', [id]);
    if (!row) throw notFound('Producto no encontrado.');

    await query('UPDATE products SET status = 0 WHERE id = ?', [id]);
    logAudit(req, 'DESACTIVAR_PRODUCTO', 'products', id, null);
    res.json({ msg: 'Producto desactivado correctamente.' });
});
