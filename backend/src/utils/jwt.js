import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function signToken(user) {
    return jwt.sign(
        { sub: String(user.id), role: user.role, email: user.email },
        env.jwtSecret,
        { expiresIn: env.jwtExpiresIn }
    );
}

export function verifyToken(token) {
    return jwt.verify(token, env.jwtSecret);
}

export function publicUser(user) {
    if (!user) return null;
    return {
        id: user.id,
        name: user.name,
        lastName: user.last_name,
        email: user.email,
        role: user.role,
        documentType: user.document_type,
        documentNumber: user.document_number,
        phone: user.phone,
        status: Boolean(user.status),
        createdAt: user.created_at
    };
}
