export class HttpError extends Error {
    constructor(status, message, errors) {
        super(message);
        this.status = status;
        if (errors) this.errors = errors;
    }
}

export const badRequest = (message, errors) => new HttpError(400, message, errors);
export const unauthorized = (message = 'No autorizado') => new HttpError(401, message);
export const forbidden = (message = 'No tienes permisos para esta acción') => new HttpError(403, message);
export const notFound = (message = 'Recurso no encontrado') => new HttpError(404, message);
export const conflict = (message = 'El recurso ya existe') => new HttpError(409, message);
