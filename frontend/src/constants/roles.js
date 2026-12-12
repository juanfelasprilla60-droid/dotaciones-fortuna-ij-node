export const ROLES = {
    GERENTE_GENERAL: 'GERENTE_GENERAL',
    ADMIN_INVENTARIO: 'ADMIN_INVENTARIO',
    EMPLEADO: 'EMPLEADO',
    CLIENTE: 'CLIENTE'
};

export const ROLE_LABELS = {
    GERENTE_GENERAL: 'Gerente general',
    ADMIN_INVENTARIO: 'Administrador de inventario',
    EMPLEADO: 'Empleado',
    CLIENTE: 'Cliente'
};

const {
    GERENTE_GENERAL: G,
    ADMIN_INVENTARIO: I,
    EMPLEADO: E,
    CLIENTE: C
} = ROLES;

export const STAFF = [G, I, E];
export const MANAGERS = [G, I];
export const PQRS_STAFF = [G, E];

export const ROUTE_ROLES = {
    '/admin': [G],
    '/empleado': [I, E],
    '/productos': STAFF,
    '/inventario': STAFF,
    '/proveedores': MANAGERS,
    '/ventas': STAFF,
    '/pedidos-admin': STAFF,
    '/pqrs-admin': PQRS_STAFF,
    '/usuarios': [G],
    '/perfil': STAFF,
    '/catalogo': [C],
    '/carrito': [C],
    '/pedidos': [C],
    '/pqrs': [C],
    '/cuenta': [C]
};

export function homeFor(role) {
    if (role === ROLES.GERENTE_GENERAL) return '/admin';
    if (role === ROLES.ADMIN_INVENTARIO || role === ROLES.EMPLEADO) return '/empleado';
    return '/catalogo';
}

export function canVisit(role, path) {
    return ROUTE_ROLES[path]?.includes(role) ?? false;
}
