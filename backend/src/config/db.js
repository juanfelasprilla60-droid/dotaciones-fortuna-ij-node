import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    namedPlaceholders: false,
    dateStrings: true,
    decimalNumbers: true,
    charset: 'utf8mb4'
});

/** Ejecuta una consulta con parámetros (prepared statement). */
export async function query(sql, params = []) {
    const [rows] = await pool.execute(sql, params);
    return rows;
}

/** Ejecuta una consulta que devuelve un único registro o null. */
export async function queryOne(sql, params = []) {
    const rows = await query(sql, params);
    return rows[0] ?? null;
}

/** Ejecuta un INSERT y devuelve el id generado. */
export async function insert(sql, params = []) {
    const [result] = await pool.execute(sql, params);
    return result.insertId;
}

/** Ejecuta una conexión transaccional. */
export async function transaction(work) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const result = await work(connection);
        await connection.commit();
        return result;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

export async function testConnection() {
    const connection = await pool.getConnection();
    try {
        await connection.ping();
    } finally {
        connection.release();
    }
}
