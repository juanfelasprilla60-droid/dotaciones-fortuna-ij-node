import { verifyToken } from '../utils/jwt.js';
import { queryOne } from '../config/db.js';
import { unauthorized, forbidden } from '../utils/http-error.js';

/** Verifica el JWT y carga el usuario activo en req.user. */
export async function authenticate(req, res, next) {
    try {
        const header = req.headers.authorization || '';
        const [scheme, token] = header.split(' ');

        if (scheme !== 'Bearer' || !token) {
            throw unauthorized('Token no proporcionado');
        }

        let payload;
        try {
            payload = verifyToken(token);
        } catch {
            throw unauthorized('Token inválido o expirado');
        }

        const user = await queryOne('SELECT * FROM users WHERE id = ? LIMIT 1', [payload.sub]);
        if (!user || !user.status) {
            throw unauthorized('La sesión no es válida');
        }

        req.user = user;
        next();
    } catch (error) {
        next(error);
    }
}

/** Restringe el acceso a los roles indicados. */
export function authorize(...roles) {
    return (req, res, next) => {
        if (!req.user) return next(unauthorized());
        if (!roles.includes(req.user.role)) return next(forbidden());
        next();
    };
}
