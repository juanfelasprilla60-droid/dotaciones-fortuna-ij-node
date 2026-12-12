import crypto from 'node:crypto';
import { query, queryOne, insert } from '../config/db.js';
import { asyncHandler } from '../utils/async-handler.js';
import { badRequest, unauthorized, conflict } from '../utils/http-error.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import { signToken, publicUser } from '../utils/jwt.js';
import { normalizeEmail, isEmail, isNonEmptyString, passwordError, cleanText } from '../utils/validation.js';
import { logAudit } from '../utils/audit.js';
import { env } from '../config/env.js';

const findById = (id) => queryOne('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
const findByEmail = (email) => queryOne('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);

/** POST /api/auth/register — registro público de clientes. */
export const register = asyncHandler(async (req, res) => {
    const name = cleanText(req.body?.name, 80);
    const lastName = cleanText(req.body?.lastName, 80);
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    const phone = cleanText(req.body?.phone, 20) || null;

    const errors = {};
    if (!name) errors.name = 'El nombre es obligatorio.';
    if (!isEmail(email)) errors.email = 'El correo no es válido.';
    const passError = passwordError(password);
    if (passError) errors.password = passError;

    if (Object.keys(errors).length) throw badRequest('Revisa los datos del registro.', errors);

    const existing = await findByEmail(email);
    if (existing) throw conflict('Ya existe una cuenta con ese correo.');

    const passwordHash = await hashPassword(password);
    const id = await insert(
        `INSERT INTO users (name, last_name, email, password_hash, role, phone, status)
         VALUES (?, ?, ?, ?, 'CLIENTE', ?, 1)`,
        [name, lastName, email, passwordHash, phone]
    );

    const user = await findById(id);
    logAudit({ user }, 'REGISTRO', 'users', id, { email });

    res.status(201).json({ token: signToken(user), data: publicUser(user) });
});

/** POST /api/auth/login */
export const login = asyncHandler(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!isEmail(email) || typeof password !== 'string' || !password) {
        throw badRequest('Correo o contraseña inválidos.');
    }

    const user = await findByEmail(email);
    if (!user) throw unauthorized('Correo o contraseña incorrectos.');
    if (!user.status) throw unauthorized('La cuenta está bloqueada. Contacta al administrador.');

    const valid = await comparePassword(password, user.password_hash);
    if (!valid) throw unauthorized('Correo o contraseña incorrectos.');

    logAudit({ user }, 'LOGIN', 'users', user.id, { email });

    res.json({ token: signToken(user), data: publicUser(user) });
});

/** GET /api/auth/renew-token */
export const renewToken = asyncHandler(async (req, res) => {
    res.json({ token: signToken(req.user), data: publicUser(req.user) });
});

/** GET /api/auth/profile */
export const getProfile = asyncHandler(async (req, res) => {
    res.json({ data: publicUser(req.user) });
});

/** PATCH /api/auth/profile */
export const updateProfile = asyncHandler(async (req, res) => {
    const name = cleanText(req.body?.name ?? req.user.name, 80);
    const lastName = cleanText(req.body?.lastName ?? req.user.last_name, 80);
    const phone = cleanText(req.body?.phone ?? req.user.phone ?? '', 20) || null;
    const documentType = cleanText(req.body?.documentType ?? req.user.document_type ?? '', 10) || null;
    const documentNumber = cleanText(req.body?.documentNumber ?? req.user.document_number ?? '', 30) || null;

    if (!isNonEmptyString(name)) throw badRequest('El nombre es obligatorio.');

    await query(
        `UPDATE users SET name = ?, last_name = ?, phone = ?, document_type = ?, document_number = ?
         WHERE id = ?`,
        [name, lastName, phone, documentType, documentNumber, req.user.id]
    );

    const user = await findById(req.user.id);
    logAudit(req, 'ACTUALIZAR_PERFIL', 'users', user.id, null);
    res.json({ data: publicUser(user) });
});

/** PATCH /api/auth/password */
export const changePassword = asyncHandler(async (req, res) => {
    const currentPassword = req.body?.currentPassword;
    const newPassword = req.body?.newPassword;

    if (typeof currentPassword !== 'string' || !currentPassword) {
        throw badRequest('Debes indicar la contraseña actual.');
    }
    const passError = passwordError(newPassword);
    if (passError) throw badRequest(passError);

    const valid = await comparePassword(currentPassword, req.user.password_hash);
    if (!valid) throw unauthorized('La contraseña actual no es correcta.');

    const passwordHash = await hashPassword(newPassword);
    await query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, req.user.id]);
    logAudit(req, 'CAMBIAR_PASSWORD', 'users', req.user.id, null);

    res.json({ msg: 'Contraseña actualizada correctamente.' });
});

/** POST /api/auth/forgot-password */
export const forgotPassword = asyncHandler(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    if (!isEmail(email)) throw badRequest('El correo no es válido.');

    const user = await findByEmail(email);
    const generic = { msg: 'Si el correo existe, recibirás las instrucciones para restablecer la contraseña.' };

    if (!user) return res.json(generic);

    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    await query(
        `INSERT INTO password_resets (user_id, token_hash, expires_at)
         VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR))`,
        [user.id, tokenHash]
    );

    // En desarrollo se devuelve el token para poder probar sin servidor de correo.
    res.json(env.isProduction ? generic : { ...generic, resetToken: token });
});

/** POST /api/auth/reset-password */
export const resetPassword = asyncHandler(async (req, res) => {
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const password = req.body?.password;

    if (!token) throw badRequest('El token es obligatorio.');
    const passError = passwordError(password);
    if (passError) throw badRequest(passError);

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const record = await queryOne(
        `SELECT * FROM password_resets
         WHERE token_hash = ? AND used = 0 AND expires_at > NOW()
         ORDER BY id DESC LIMIT 1`,
        [tokenHash]
    );

    if (!record) throw badRequest('El token es inválido o ha expirado.');

    const passwordHash = await hashPassword(password);
    await query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, record.user_id]);
    await query('UPDATE password_resets SET used = 1 WHERE id = ?', [record.id]);

    res.json({ msg: 'Contraseña restablecida correctamente.' });
});
