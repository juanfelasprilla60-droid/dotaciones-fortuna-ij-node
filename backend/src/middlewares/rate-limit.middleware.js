import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const fifteenMinutes = 15 * 60 * 1000;

export const globalLimiter = rateLimit({
    windowMs: fifteenMinutes,
    max: env.rateLimit.globalMax,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { msg: 'Demasiadas peticiones. Intenta de nuevo en unos minutos.' }
});

export const authLimiter = rateLimit({
    windowMs: fifteenMinutes,
    max: env.rateLimit.authMax,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { msg: 'Demasiados intentos. Espera unos minutos antes de reintentar.' }
});
