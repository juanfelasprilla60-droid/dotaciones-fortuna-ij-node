import { query, queryOne, insert } from '../config/db.js';
import { asyncHandler } from '../utils/async-handler.js';
import { badRequest, notFound } from '../utils/http-error.js';
import { logAudit } from '../utils/audit.js';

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

function mapItem(row) {
    const price = Number(row.sale_price);
    const quantity = Number(row.quantity);
    const stock = Number(row.stock);
    return {
        productId: row.product_id,
        name: row.name,
        image: row.image,
        code: row.code,
        unit: row.unit,
        price,
        quantity,
        subtotal: price * quantity,
        stock,
        available: Boolean(row.status) && stock >= quantity,
        variant: parseJson(row.variant) ?? {
            code: row.code,
            material: row.material,
            color: row.color,
            size: row.size
        },
        customization: parseJson(row.customization)
    };
}

async function buildCart(userId) {
    const rows = await query(
        `SELECT c.*, p.name, p.image, p.sale_price, p.stock, p.status,
                p.code, p.material, p.color, p.size, p.unit
         FROM cart_items c
         JOIN products p ON p.id = c.product_id
         WHERE c.user_id = ?
         ORDER BY c.id ASC`,
        [userId]
    );

    const items = rows.map(mapItem);
    const total = items.reduce((sum, item) => sum + item.subtotal, 0)
        - items.filter((item) => !item.available).reduce((sum, item) => sum + item.subtotal, 0);

    return {
        items,
        count: items.reduce((sum, item) => sum + item.quantity, 0),
        total: Math.max(0, total)
    };
}

/** GET /api/cart */
export const getCart = asyncHandler(async (req, res) => {
    res.json({ data: await buildCart(req.user.id) });
});

/** POST /api/cart/items */
export const addItem = asyncHandler(async (req, res) => {
    const productId = parseId(req.body?.productId);
    const quantity = Number(req.body?.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
        throw badRequest('La cantidad debe ser mayor que cero.');
    }

    const product = await queryOne('SELECT * FROM products WHERE id = ? LIMIT 1', [productId]);
    if (!product) throw notFound('Producto no encontrado.');
    if (product.kind !== 'TERMINADO' || !product.status || Number(product.sale_price) <= 0) {
        throw badRequest('El producto no está disponible para la venta.');
    }

    const existing = await queryOne(
        'SELECT * FROM cart_items WHERE user_id = ? AND product_id = ? LIMIT 1',
        [req.user.id, productId]
    );

    const nextQuantity = (existing ? Number(existing.quantity) : 0) + quantity;
    if (nextQuantity > Number(product.stock)) {
        throw badRequest(`Stock insuficiente. Disponible: ${Number(product.stock)}.`);
    }

    const variant = req.body?.variant ? JSON.stringify(req.body.variant) : null;
    const customization = req.body?.customization ? JSON.stringify(req.body.customization) : null;

    if (existing) {
        await query(
            'UPDATE cart_items SET quantity = ?, variant = COALESCE(?, variant), customization = COALESCE(?, customization) WHERE id = ?',
            [nextQuantity, variant, customization, existing.id]
        );
    } else {
        await insert(
            `INSERT INTO cart_items (user_id, product_id, quantity, variant, customization)
             VALUES (?, ?, ?, ?, ?)`,
            [req.user.id, productId, quantity, variant, customization]
        );
    }

    logAudit(req, 'CARRITO_AGREGAR', 'cart_items', productId, { quantity });
    res.status(201).json({ data: await buildCart(req.user.id) });
});

/** PATCH /api/cart/items/:productId */
export const updateItem = asyncHandler(async (req, res) => {
    const productId = parseId(req.params.productId);
    const quantity = Number(req.body?.quantity);
    if (!Number.isFinite(quantity) || quantity < 0) {
        throw badRequest('La cantidad no es válida.');
    }

    const existing = await queryOne(
        'SELECT * FROM cart_items WHERE user_id = ? AND product_id = ? LIMIT 1',
        [req.user.id, productId]
    );
    if (!existing) throw notFound('El producto no está en el carrito.');

    if (quantity === 0) {
        await query('DELETE FROM cart_items WHERE id = ?', [existing.id]);
        return res.json({ data: await buildCart(req.user.id) });
    }

    const product = await queryOne('SELECT stock FROM products WHERE id = ? LIMIT 1', [productId]);
    if (!product) throw notFound('Producto no encontrado.');
    if (quantity > Number(product.stock)) {
        throw badRequest(`Stock insuficiente. Disponible: ${Number(product.stock)}.`);
    }

    await query('UPDATE cart_items SET quantity = ? WHERE id = ?', [quantity, existing.id]);
    logAudit(req, 'CARRITO_ACTUALIZAR', 'cart_items', productId, { quantity });
    res.json({ data: await buildCart(req.user.id) });
});

/** DELETE /api/cart/items/:productId */
export const removeItem = asyncHandler(async (req, res) => {
    const productId = parseId(req.params.productId);
    await query('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?', [req.user.id, productId]);
    logAudit(req, 'CARRITO_QUITAR', 'cart_items', productId, null);
    res.json({ data: await buildCart(req.user.id) });
});

/** DELETE /api/cart */
export const clearCart = asyncHandler(async (req, res) => {
    await query('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);
    logAudit(req, 'CARRITO_VACIAR', 'cart_items', null, null);
    res.json({ data: await buildCart(req.user.id) });
});

export { buildCart };
