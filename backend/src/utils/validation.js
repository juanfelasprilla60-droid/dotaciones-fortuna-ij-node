export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const ROLES = ['GERENTE_GENERAL', 'ADMIN_INVENTARIO', 'EMPLEADO', 'CLIENTE'];

export function normalizeEmail(value) {
    return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function isEmail(value) {
    return typeof value === 'string' && EMAIL_RE.test(value);
}

export function isNonEmptyString(value) {
    return typeof value === 'string' && value.trim().length > 0;
}

export function passwordError(value) {
    if (typeof value !== 'string') return 'La contraseña es obligatoria.';
    if (value.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
    if (value.length > 72) return 'La contraseña no puede superar 72 caracteres.';
    if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
        return 'La contraseña debe incluir al menos una letra y un número.';
    }
    return null;
}

export function cleanText(value, maxLength) {
    if (typeof value !== 'string') return '';
    const text = value.trim();
    return maxLength ? text.slice(0, maxLength) : text;
}

export function toBoolean(value) {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    if (typeof value === 'string') return ['true', '1', 'yes', 'si', 'sí'].includes(value.toLowerCase());
    return false;
}
