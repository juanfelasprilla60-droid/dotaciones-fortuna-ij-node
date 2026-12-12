import { createApp } from './app.js';
import { env } from './config/env.js';
import { testConnection, pool } from './config/db.js';

const app = createApp();

async function start() {
    try {
        await testConnection();
        app.listen(env.port, () => {
            console.log(`API corriendo en http://localhost:${env.port}`);
            console.log(`Entorno: ${env.nodeEnv}`);
        });
    } catch (error) {
        console.error('No fue posible iniciar el servidor:', error.message);
        await pool.end().catch(() => {});
        process.exit(1);
    }
}

start();
