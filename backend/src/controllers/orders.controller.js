import { query, queryOne, transaction } from '../config/db.js';
import { asyncHandler } from '../utils/async-handler.js';
import { badRequest, notFound, forbidden } from '../utils/http-error.js';
import { cleanText } from '../utils/validation.js';
import { parsePagination, paginated } from '../utils/pagination.js';
import { logAudit } from '../utils/audit.js';

const STAFF = ['GERENTE_GENERAL', 'ADMIN_INVENTARIO', 'EMPLEADO'];

const TRANSITIONS = {
    PENDIENTE: ['CONFIRMADO', 'CANCELADO'],
    CONFIRMADO: ['EN_PREPARACION', 'CANCELADO'],
    EN_PREPARACION: ['ENVIADO', 'CANCELADO'],
    ENVIADO: ['ENTREGADO'],
    ENTREGADO: [],
    CANCELADO: []
};

function parseId(value) {
    const id = Number.parseInt(value, 10);
    if (!Number.isInteger(id) || id <= 0) throw badRequest('Identificador inválido.');
    return id;
}

function parseJson(value, fallback = null) {
    if (value == null) return fallback;
    if (typeof value === 'object') return value;
    try { return JSON.parse(value); } catch { return fallback; }
}

function mapOrder(order, items, history) {
    return {
        id: order.id,
        code: order.code,
        userId: order.user_id,
        userName: order.user_name,
        userEmail: order.user_email,
        status: order.status,
        total: Number(order.total),
        shippingAddress: parseJson(order.shipping_address, {}),
        notes: order.notes,
        carrier: order.carrier,
        trackingNumber: order.tracking_number,
        createdAt: order.created_at,
        updatedAt: order.updated_at,
        items: items.map((item) => ({
            productId: item.product_id,
            name: item.name,
            quantity: Number(item.quantity),
            unitPrice: Number(item.unit_price),
            subtotal: Number(item.subtotal),
            variant: parseJson(item.variant)
        })),
        history: history.map((entry) => ({
            status: entry.status,
            note: entry.note,
            userName: entry.user_name,
            date: entry.created_at
        }))
    };
}

async function hydrateOrders(rows) {
    if (!rows.length) return [];
    const ids = rows.map((row) => row.id);
    const placeholders = ids.map(() => '?').join(',');

    const items = await query(
        `SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`,
        ids
    );
    const history = await query(
        `SELECT h.*, u.name AS user_name
         FROM order_status_history h
         LEFT JOIN users u ON u.id = h.user_id
         WHERE h.order_id IN (${placeholders})
         ORDER BY h.id ASC`,
        ids
    );

    const itemsByOrder = new Map();
    for (const item of items) {
        if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
        itemsByOrder.get(item.order_id).push(item);
    }
    const historyByOrder = new Map();
    for (const entry of history) {
        if (!historyByOrder.has(entry.order_id)) historyByOrder.set(entry.order_id, []);
        historyByOrder.get(entry.order_id).push(entry);
    }

    return rows.map((order) => mapOrder(
        order,
        itemsByOrder.get(order.id) ?? [],
        historyByOrder.get(order.id) ?? []
    ));
}

const ORDER_SELECT = `SELECT o.*, u.name AS user_name, u.email AS user_email
    FROM orders o JOIN users u ON u.id = o.user_id`;

async function loadOrder(id) {
    const order = await queryOne(`${ORDER_SELECT} WHERE o.id = ? LIMIT 1`, [id]);
    if (!order) return null;
    const [hydrated] = await hydrateOrders([order]);
    return hydrated;
}

function validateShipping(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw badRequest('Los datos de envío son obligatorios.');
    }
    const errors = {};
    const shipping = {};
    for (const field of ['receiverName', 'phone', 'address', 'city', 'department']) {
        const text = cleanText(value[field], 150);
        if (!text) errors[field] = 'Este campo es obligatorio.';
        shipping[field] = text;
    }
    shipping.details = cleanText(value.details, 150) || null;
    if (Object.keys(errors).length) throw badRequest('Revisa los datos de envío.', errors);
    return shipping;
}

function generateCode() {
    const stamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `ORD-${stamp}-${random}`;
}

/** POST /api/orders — checkout del carrito. */
export const createOrder = asyncHandler(async (req, res) => {
    const shippingAddress = validateShipping(req.body?.shippingAddress);
    const notes = cleanText(req.body?.notes, 300) || null;
    const code = generateCode();

    const orderId = await transaction(async (connection) => {
        const [cartRows] = await connection.execute(
            `SELECT c.*, p.name, p.sale_price, p.stock, p.status, p.kind
             FROM cart_items c
             JOIN products p ON p.id = c.product_id
             WHERE c.user_id = ?
             ORDER BY c.id ASC
             FOR UPDATE`,
            [req.user.id]
        );

        if (!cartRows.length) throw badRequest('El carrito está vacío.');

        let total = 0;
        for (const item of cartRows) {
            if (item.kind !== 'TERMINADO' || !item.status) {
                throw badRequest(`El producto "${item.name}" ya no está disponible.`);
            }
            if (Number(item.stock) < Number(item.quantity)) {
                throw badRequest(`Stock insuficiente para "${item.name}". Disponible: ${Number(item.stock)}.`);
            }
            total += Number(item.sale_price) * Number(item.quantity);
        }

        const [orderResult] = await connection.execute(
            `INSERT INTO orders (code, user_id, status, total, shipping_address, notes)
             VALUES (?, ?, 'PENDIENTE', ?, ?, ?)`,
            [code, req.user.id, total, JSON.stringify(shippingAddress), notes]
        );
        const id = orderResult.insertId;

        for (const item of cartRows) {
            const quantity = Number(item.quantity);
            const price = Number(item.sale_price);
            const newStock = Number(item.stock) - quantity;
            const variantJson = item.variant == null
                ? null
                : (typeof item.variant === 'string' ? item.variant : JSON.stringify(item.variant));

            await connection.execute(
                `INSERT INTO order_items (order_id, product_id, name, quantity, unit_price, subtotal, variant)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [id, item.product_id, item.name, quantity, price, price * quantity, variantJson]
            );

            await connection.execute('UPDATE products SET stock = ? WHERE id = ?', [newStock, item.product_id]);

            await connection.execute(
                `INSERT INTO inventory_movements
                    (product_id, type, quantity, stock_after, unit_cost, reason, reference_document, user_id)
                 VALUES (?, 'SALIDA', ?, ?, ?, ?, ?, ?)`,
                [item.product_id, quantity, newStock, price, `Pedido ${code}`, code, req.user.id]
            );
        }

        await connection.execute(
            `INSERT INTO order_status_history (order_id, status, note, user_id)
             VALUES (?, 'PENDIENTE', 'Pedido creado', ?)`,
            [id, req.user.id]
        );

        await connection.execute('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);
        return id;
    });

    logAudit(req, 'CREAR_PEDIDO', 'orders', orderId, { code });
    res.status(201).json({ data: await loadOrder(orderId) });
});

/** GET /api/orders/my */
export const listMyOrders = asyncHandler(async (req, res) => {
    const rows = await query(
        `${ORDER_SELECT} WHERE o.user_id = ? ORDER BY o.id DESC`,
        [req.user.id]
    );
    res.json({ items: await hydrateOrders(rows), total: rows.length, page: 1, limit: rows.length, pages: 1 });
});

/** GET /api/orders — listado para personal. */
export const listOrders = asyncHandler(async (req, res) => {
    if (!STAFF.includes(req.user.role)) throw forbidden();

    const { page, limit, offset } = parsePagination(req.query);
    const where = [];
    const params = [];

    if (req.query.status) {
        const status = String(req.query.status).toUpperCase();
        if (TRANSITIONS[status]) {
            where.push('o.status = ?');
            params.push(status);
        }
    }
    if (req.query.search) {
        const like = `%${String(req.query.search).trim()}%`;
        where.push('(o.code LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
        params.push(like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const totalRow = await queryOne(
        `SELECT COUNT(*) AS total FROM orders o JOIN users u ON u.id = o.user_id ${whereSql}`,
        params
    );
    const rows = await query(
        `${ORDER_SELECT} ${whereSql} ORDER BY o.id DESC LIMIT ${limit} OFFSET ${offset}`,
        params
    );

    res.json(paginated(await hydrateOrders(rows), Number(totalRow.total), { page, limit }));
});

/** GET /api/orders/:id */
export const getOrder = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const row = await queryOne(`${ORDER_SELECT} WHERE o.id = ? LIMIT 1`, [id]);
    if (!row) throw notFound('Pedido no encontrado.');
    if (!STAFF.includes(req.user.role) && row.user_id !== req.user.id) throw forbidden();
    res.json({ data: (await hydrateOrders([row]))[0] });
});

async function restoreStock(connection, orderId, code, userId) {
    const [items] = await connection.execute(
        'SELECT * FROM order_items WHERE order_id = ?',
        [orderId]
    );

    for (const item of items) {
        if (!item.product_id) continue;
        const [products] = await connection.execute(
            'SELECT stock, unit_cost FROM products WHERE id = ? FOR UPDATE',
            [item.product_id]
        );
        const product = products[0];
        if (!product) continue;

        const newStock = Number(product.stock) + Number(item.quantity);
        await connection.execute('UPDATE products SET stock = ? WHERE id = ?', [newStock, item.product_id]);
        await connection.execute(
            `INSERT INTO inventory_movements
                (product_id, type, quantity, stock_after, unit_cost, reason, reference_document, user_id)
             VALUES (?, 'ENTRADA', ?, ?, ?, ?, ?, ?)`,
            [item.product_id, Number(item.quantity), newStock, Number(product.unit_cost),
                `Cancelación pedido ${code}`, code, userId]
        );
    }
}

/** PATCH /api/orders/:id/status — cambios de estado del personal. */
export const updateOrderStatus = asyncHandler(async (req, res) => {
    if (!STAFF.includes(req.user.role)) throw forbidden();

    const id = parseId(req.params.id);
    const nextStatus = String(req.body?.status ?? '').toUpperCase();
    const note = cleanText(req.body?.note, 250) || null;

    if (!TRANSITIONS[nextStatus]) throw badRequest('Estado inválido.');
    const carrier = cleanText(req.body?.carrier, 60) || null;
    const trackingNumber = cleanText(req.body?.trackingNumber, 80) || null;

    await transaction(async (connection) => {
        const [rows] = await connection.execute('SELECT * FROM orders WHERE id = ? FOR UPDATE', [id]);
        const order = rows[0];
        if (!order) throw notFound('Pedido no encontrado.');

        const allowed = TRANSITIONS[order.status] ?? [];
        if (!allowed.includes(nextStatus)) {
            throw badRequest(`No se puede pasar de ${order.status} a ${nextStatus}.`);
        }

        if (nextStatus === 'CANCELADO') {
            await restoreStock(connection, id, order.code, req.user.id);
        }

        await connection.execute(
            `UPDATE orders SET status = ?, carrier = COALESCE(?, carrier),
                tracking_number = COALESCE(?, tracking_number) WHERE id = ?`,
            [nextStatus, carrier, trackingNumber, id]
        );
        await connection.execute(
            `INSERT INTO order_status_history (order_id, status, note, user_id) VALUES (?, ?, ?, ?)`,
            [id, nextStatus, note, req.user.id]
        );
    });

    logAudit(req, 'ACTUALIZAR_PEDIDO', 'orders', id, { status: nextStatus });
    res.json({ data: await loadOrder(id) });
});

/** PATCH /api/orders/:id/cancel — cliente cancela pedido pendiente. */
export const cancelOrder = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const reason = cleanText(req.body?.reason, 250) || 'Cancelado por el cliente';
    const staff = STAFF.includes(req.user.role);

    await transaction(async (connection) => {
        const [rows] = await connection.execute('SELECT * FROM orders WHERE id = ? FOR UPDATE', [id]);
        const order = rows[0];
        if (!order) throw notFound('Pedido no encontrado.');

        if (!staff && order.user_id !== req.user.id) throw forbidden();
        if (order.status === 'CANCELADO') throw badRequest('El pedido ya está cancelado.');
        if (order.status === 'ENTREGADO') throw badRequest('Un pedido entregado no se puede cancelar.');
        if (!staff && order.status !== 'PENDIENTE') {
            throw badRequest('Solo puedes cancelar pedidos pendientes.');
        }

        await restoreStock(connection, id, order.code, req.user.id);
        await connection.execute('UPDATE orders SET status = ? WHERE id = ?', ['CANCELADO', id]);
        await connection.execute(
            `INSERT INTO order_status_history (order_id, status, note, user_id) VALUES (?, 'CANCELADO', ?, ?)`,
            [id, reason, req.user.id]
        );
    });

    logAudit(req, 'CANCELAR_PEDIDO', 'orders', id, null);
    res.json({ data: await loadOrder(id) });
});
