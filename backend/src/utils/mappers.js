function parseJson(value) {
    if (value == null) return null;
    if (typeof value === 'object') return value;
    try { return JSON.parse(value); } catch { return null; }
}

export function mapProduct(row) {
    if (!row) return null;
    const supplier = parseJson(row.supplier_json);
    return {
        id: row.id,
        code: row.code,
        name: row.name,
        description: row.description,
        category: row.category,
        material: row.material,
        color: row.color,
        size: row.size,
        unit: row.unit,
        kind: row.kind,
        stock: Number(row.stock),
        minStock: Number(row.min_stock),
        unitPrice: Number(row.unit_cost),
        salePrice: Number(row.sale_price),
        image: row.image,
        location: row.location,
        supplierId: row.supplier_id,
        supplier: supplier && supplier.id ? { id: supplier.id, name: supplier.name } : null,
        status: Boolean(row.status),
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

/** Versión sin datos internos (costos ni proveedor) para catálogo público. */
export function mapPublicProduct(row) {
    const product = mapProduct(row);
    if (!product) return null;
    delete product.unitPrice;
    delete product.supplierId;
    delete product.supplier;
    return product;
}

export function mapSupplier(row) {
    if (!row) return null;
    return {
        id: row.id,
        name: row.name,
        nit: row.nit,
        contactName: row.contact_name,
        phone: row.phone,
        email: row.email,
        address: row.address,
        suppliedMaterials: parseJson(row.supplied_materials) ?? [],
        notes: row.notes,
        status: Boolean(row.status),
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}
