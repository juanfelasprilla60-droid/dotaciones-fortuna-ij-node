const MAX_LIMIT = 100;

/** Normaliza ?page y ?limit para paginación. */
export function parsePagination(query = {}, defaultLimit = 20) {
    const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
    const limit = Math.min(
        MAX_LIMIT,
        Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit)
    );
    return { page, limit, offset: (page - 1) * limit };
}

export function paginated(items, total, { page, limit }) {
    return {
        items,
        total,
        page,
        limit,
        pages: Math.max(1, Math.ceil(total / limit))
    };
}
