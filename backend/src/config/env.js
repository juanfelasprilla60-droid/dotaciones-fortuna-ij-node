import process from 'node:process';

const required = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];

for (const key of required) {
    if (!process.env[key]) {
        console.error(`Falta la variable de entorno obligatoria: ${key}`);
        process.exit(1);
    }
}

if (process.env.JWT_SECRET.length < 32) {
    console.error('JWT_SECRET debe tener al menos 32 caracteres.');
    process.exit(1);
}

export const env = {
    port: Number(process.env.PORT) || 3000,
    nodeEnv: process.env.NODE_ENV || 'development',
    isProduction: process.env.NODE_ENV === 'production',
    db: {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME
    },
    jwtSecret: process.env.JWT_SECRET,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
    corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
        .split(',').map((origin) => origin.trim()).filter(Boolean),
    rateLimit: {
        globalMax: Number(process.env.RATE_LIMIT_GLOBAL_MAX) || 1000,
        authMax: Number(process.env.RATE_LIMIT_AUTH_MAX) || 20
    },
    seed: {
        name: process.env.SEED_GERENTE_NAME || 'Gerente',
        lastName: process.env.SEED_GERENTE_LAST_NAME || 'General',
        email: process.env.SEED_GERENTE_EMAIL || 'gerente@dotacionesfortunaij.com',
        password: process.env.SEED_GERENTE_PASSWORD || 'Admin123*',
        documentType: process.env.SEED_GERENTE_DOCUMENT_TYPE || 'CC',
        documentNumber: process.env.SEED_GERENTE_DOCUMENT_NUMBER || '1000000000'
    }
};
