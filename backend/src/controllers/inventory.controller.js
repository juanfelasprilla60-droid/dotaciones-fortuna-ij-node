import { query, queryOne, transaction } from '../config/db.js';
import { asyncHandler } from '../utils/async-handler.js';
import { badRequest, notFound } from '../utils/http-error.js';
import { cleanText } from '../utils/validation.js';
import { parsePagination, paginated } from '../utils/pagination.js';
import { logAudit } from '../utils/audit.js';

function parseId(value) {
    const id = Number.parseInt(value, 10);
    if (!Number.isInteger(id) || id <= 0) throw badRequest('Identificador inválido.');
    return id;
}

function positiveNumber(value, message) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) throw badRequest(message);
    return parsed;
}

function mapMovement(row) {
    return {
        id: row.id,
        productId: row.product_id,
        productName: row.product_name,
        productCode: row.product_code,
        type: row.type,
        quantity: Number(row.quantity),
        stockAfter: Number(row.stock_after),
        unitCost: Number(row.unit_cost),
        reason: row.reason,
        referenceDocument: row.reference_document,
        supplierId: row.supplier_id,
        userId: row.user_id,
        userName: row.user_name,
        createdAt: row.created_at
    };
}

async function loadMovement(id) {
    return queryOne(
        `SELECT m.*, p.name AS product_name, p.code AS product_code, u.name AS user_name
         FROM inventory_movements m
         JOIN products p ON p.id = m.product_id
         LEFT JOIN users u ON u.id = m.user_id
         WHERE m.id = ? LIMIT 1`,
        [id]
    );
}

/** GET /api/inventory/movements — Kardex con filtros y paginación. */
export const listMovements = asyncHandler(async (req, res) => {
    const { page, limit, offset } = parsePagination(req.query, 25);
    const where = [];
    const params = [];

    if (req.query.productId) {
        where.push('m.product_id = ?');
        params.push(parseId(req.query.productId));
    }
    if (req.query.type) {
        const type = String(req.query.type).toUpperCase();
        if (['ENTRADA', 'SALIDA', 'AJUSTE'].includes(type)) {
            where.push('m.type = ?');
            params.push(type);
        }
    }
    if (req.query.kind) {
        where.push('p.kind = ?');
        params.push(String(req.query.kind).toUpperCase());
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const totalRow = await queryOne(
        `SELECT COUNT(*) AS total FROM inventory_movements m
         JOIN products p ON p.id = m.product_id ${whereSql}`,
        params
    );
    const rows = await query(
        `SELECT m.*, p.name AS product_name, p.code AS product_code, u.name AS user_name
         FROM inventory_movements m
         JOIN products p ON p.id = m.product_id
         LEFT JOIN users u ON u.id = m.user_id
         ${whereSql}
         ORDER BY m.id DESC
         LIMIT ${limit} OFFSET ${offset}`,
        params
    );

    res.json(paginated(rows.map(mapMovement), Number(totalRow.total), { page, limit }));
});

/** POST /api/inventory/movements/entry */
export const registerEntry = asyncHandler(async (req, res) => {
    const productId = parseId(req.body?.productId);
    const quantity = positiveNumber(req.body?.quantity, 'La cantidad debe ser mayor que cero.');
    const reason = cleanText(req.body?.reason, 250);
    if (!reason) throw badRequest('El motivo es obligatorio.');

    const unitCost = req.body?.unitCost !== undefined ? Number(req.body.unitCost) : null;
    if (unitCost !== null && (!Number.isFinite(unitCost) || unitCost < 0)) {
        throw badRequest('El costo unitario no es válido.');
    }
    const supplierId = req.body?.supplierId ? parseId(req.body.supplierId) : null;
    if (supplierId) {
        const supplier = await queryOne('SELECT id FROM suppliers WHERE id = ? LIMIT 1', [supplierId]);
        if (!supplier) throw badRequest('El proveedor indicado no existe.');
    }
    const referenceDocument = cleanText(req.body?.referenceDocument, 80) || null;

    const movementId = await transaction(async (connection) => {
        const [rows] = await connection.execute('SELECT * FROM products WHERE id = ? FOR UPDATE', [productId]);
        const product = rows[0];
        if (!product) throw notFound('Producto no encontrado.');

        const newStock = Number(product.stock) + quantity;
        await connection.execute(
            `UPDATE products SET stock = ?, unit_cost = COALESCE(?, unit_cost),
                supplier_id = COALESCE(?, supplier_id) WHERE id = ?`,
            [newStock, unitCost, supplierId, productId]
        );

        const [result] = await connection.execute(
            `INSERT INTO inventory_movements
                (product_id, type, quantity, stock_after, unit_cost, reason, reference_document, supplier_id, user_id)
             VALUES (?, 'ENTRADA', ?, ?, ?, ?, ?, ?, ?)`,
            [productId, quantity, newStock, unitCost ?? Number(product.unit_cost), reason,
                referenceDocument, supplierId, req.user.id]
        );
        return result.insertId;
    });

    logAudit(req, 'INVENTARIO_ENTRADA', 'products', productId, { quantity });
    res.status(201).json({ data: mapMovement(await loadMovement(movementId)) });
});

/** POST /api/inventory/movements/exit */
export const registerExit = asyncHandler(async (req, res) => {
    const productId = parseId(req.body?.productId);
    const quantity = positiveNumber(req.body?.quantity, 'La cantidad debe ser mayor que cero.');
    const reason = cleanText(req.body?.reason, 250);
    if (!reason) throw badRequest('El motivo es obligatorio.');
    const referenceDocument = cleanText(req.body?.referenceDocument, 80) || null;

    const movementId = await transaction(async (connection) => {
        const [rows] = await connection.execute('SELECT * FROM products WHERE id = ? FOR UPDATE', [productId]);
        const product = rows[0];
        if (!product) throw notFound('Producto no encontrado.');

        const currentStock = Number(product.stock);
        if (currentStock < quantity) {
            throw badRequest(`Stock insuficiente. Disponible: ${currentStock}.`);
        }

        const newStock = currentStock - quantity;
        await connection.execute('UPDATE products SET stock = ? WHERE id = ?', [newStock, productId]);

        const [result] = await connection.execute(
            `INSERT INTO inventory_movements
                (product_id, type, quantity, stock_after, unit_cost, reason, reference_document, user_id)
             VALUES (?, 'SALIDA', ?, ?, ?, ?, ?, ?)`,
            [productId, quantity, newStock, Number(product.unit_cost), reason, referenceDocument, req.user.id]
        );
        return result.insertId;
    });

    logAudit(req, 'INVENTARIO_SALIDA', 'products', productId, { quantity });
    res.status(201).json({ data: mapMovement(await loadMovement(movementId)) });
});

/** POST /api/inventory/movements/adjustment — fija el stock a un valor exacto. */
export const registerAdjustment = asyncHandler(async (req, res) => {
    const productId = parseId(req.body?.productId);
    const newStock = Number(req.body?.newStock);
    if (!Number.isFinite(newStock) || newStock < 0) {
        throw badRequest('El nuevo stock debe ser un número mayor o igual a cero.');
    }
    const reason = cleanText(req.body?.reason, 250);
    if (!reason) throw badRequest('El motivo es obligatorio.');

    const movementId = await transaction(async (connection) => {
        const [rows] = await connection.execute('SELECT * FROM products WHERE id = ? FOR UPDATE', [productId]);
        const product = rows[0];
        if (!product) throw notFound('Producto no encontrado.');

        const difference = newStock - Number(product.stock);
        await connection.execute('UPDATE products SET stock = ? WHERE id = ?', [newStock, productId]);

        const [result] = await connection.execute(
            `INSERT INTO inventory_movements
                (product_id, type, quantity, stock_after, unit_cost, reason, user_id)
             VALUES (?, 'AJUSTE', ?, ?, ?, ?, ?)`,
            [productId, difference, newStock, Number(product.unit_cost), reason, req.user.id]
        );
        return result.insertId;
    });

    logAudit(req, 'INVENTARIO_AJUSTE', 'products', productId, { newStock });
    res.status(201).json({ data: mapMovement(await loadMovement(movementId)) });
});
