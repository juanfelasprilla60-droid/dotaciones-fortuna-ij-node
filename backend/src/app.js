import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { globalLimiter } from './middlewares/rate-limit.middleware.js';
import { notFound, errorHandler } from './middlewares/error.middleware.js';
import authRoute from './routes/auth.routes.js';
import usersRoute from './routes/users.routes.js';
import productsRoute from './routes/products.routes.js';
import suppliersRoute from './routes/suppliers.routes.js';
import inventoryRoute from './routes/inventory.routes.js';
import cartRoute from './routes/cart.routes.js';
import ordersRoute from './routes/orders.routes.js';
import pqrsRoute from './routes/pqrs.routes.js';

export function createApp() {
    const app = express();

    app.use(helmet());
    app.use(globalLimiter);

    app.use(cors({
        origin(origin, callback) {
            if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
            return callback(new Error('Origen no permitido por CORS'));
        },
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        credentials: true
    }));

    app.use(express.json({ limit: '1mb' }));

    app.get('/health', (req, res) => res.status(200).json({
        msg: 'Servidor de Dotaciones Fortuna IJ funcionando',
        env: env.nodeEnv
    }));

    app.use('/api/auth', authRoute);
    app.use('/api/users', usersRoute);
    app.use('/api/products', productsRoute);
    app.use('/api/suppliers', suppliersRoute);
    app.use('/api/inventory', inventoryRoute);
    app.use('/api/cart', cartRoute);
    app.use('/api/orders', ordersRoute);
    app.use('/api/pqrs', pqrsRoute);

    app.use(notFound);

    app.use((error, req, res, next) => {
        if (error.message === 'Origen no permitido por CORS') {
            return res.status(403).json({ msg: error.message });
        }
        return errorHandler(error, req, res, next);
    });

    return app;
}
