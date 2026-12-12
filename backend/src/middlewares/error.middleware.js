import { HttpError } from '../utils/http-error.js';

export function notFound(req, res) {
    res.status(404).json({ msg: `Ruta ${req.method} ${req.originalUrl} no encontrada` });
}

export function errorHandler(error, req, res, next) { // eslint-disable-line no-unused-vars
    if (error instanceof HttpError) {
        return res.status(error.status).json({
            msg: error.message,
            ...(error.errors ? { errors: error.errors } : {})
        });
    }

    if (error?.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
            msg: 'El registro ya existe (correo, documento o código duplicado).'
        });
    }

    if (error?.type === 'entity.parse.failed') {
        return res.status(400).json({ msg: 'El cuerpo de la petición no es un JSON válido' });
    }

    console.error(error);
    return res.status(500).json({ msg: 'Error interno del servidor' });
}
