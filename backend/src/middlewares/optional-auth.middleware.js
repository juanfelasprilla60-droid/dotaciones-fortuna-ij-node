import { verifyToken } from '../utils/jwt.js';
import { queryOne } from '../config/db.js';

/**
 * Si llega un Bearer válido, carga el usuario en req.user.
 * Si no llega o es inválido, continúa como invitado (no bloquea).
 */
export async function optionalAuth(req, res, next) {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) return next();

    try {
        const payload = verifyToken(token);
        const user = await queryOne('SELECT * FROM users WHERE id = ? LIMIT 1', [payload.sub]);
        if (user && user.status) req.user = user;
    } catch {
        // Token inválido: se continúa como invitado.
    }
    next();
}
