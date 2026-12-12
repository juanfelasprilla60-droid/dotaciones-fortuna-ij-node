import { pool, query } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { hashPassword } from '../src/utils/password.js';

const USERS = [
    {
        name: env.seed.name,
        lastName: env.seed.lastName,
        email: env.seed.email,
        password: env.seed.password,
        role: 'GERENTE_GENERAL',
        documentType: env.seed.documentType,
        documentNumber: env.seed.documentNumber,
        phone: '3000000000'
    },
    {
        name: 'Empleado',
        lastName: 'Demo',
        email: 'empleado@dotacionesfortunaij.com',
        password: 'Admin123*',
        role: 'EMPLEADO',
        documentType: 'CC',
        documentNumber: '1000000001',
        phone: '3000000001'
    },
    {
        name: 'Cliente',
        lastName: 'Demo',
        email: 'cliente@dotacionesfortunaij.com',
        password: 'Admin123*',
        role: 'CLIENTE',
        documentType: 'CC',
        documentNumber: '1000000002',
        phone: '3000000002'
    }
];

const SUPPLIERS = [
    {
        name: 'Textiles Andinos S.A.S.',
        nit: '900123456-1',
        contactName: 'Laura Gómez',
        phone: '3101112233',
        email: 'ventas@textilesandinos.com',
        address: 'Calle 15 # 20-30, Bogotá',
        suppliedMaterials: ['TELAS', 'HILOS'],
        notes: 'Proveedor principal de telas'
    },
    {
        name: 'Insumos del Norte',
        nit: '900654321-2',
        contactName: 'Carlos Ruiz',
        phone: '3202223344',
        email: 'contacto@insumosnorte.com',
        address: 'Carrera 8 # 12-45, Medellín',
        suppliedMaterials: ['INSUMOS', 'BOTONES', 'CIERRES'],
        notes: 'Buen tiempo de entrega'
    }
];

const PRODUCTS = [
    ['CAM-001', 'Camisa industrial manga larga', 'Camisa de trabajo en drill, resistente y cómoda.', 'CAMISAS', 'Drill', 'Azul', 'M', 'UNIDAD', 'TERMINADO', 40, 10, 35000, 65000, '/assets/img/uniforme-industrial.png', 'Bodega Principal'],
    ['JEAN-001', 'Jean industrial', 'Jean reforzado para trabajo pesado.', 'JEANS', 'Denim', 'Negro', '32', 'UNIDAD', 'TERMINADO', 25, 8, 48000, 89000, '/assets/img/pantalon-jean-industrial.png', 'Bodega Principal'],
    ['BOT-001', 'Botas de seguridad', 'Botas con punta de acero y suela antideslizante.', 'BOTAS', 'Cuero', 'Café', '42', 'PAR', 'TERMINADO', 15, 5, 85000, 150000, '/assets/img/botas-punta-acero-azul.png', 'Bodega Principal'],
    ['CHA-001', 'Chaleco reflectivo', 'Chaleco de alta visibilidad.', 'CHAQUETAS', 'Poliéster', 'Naranja', 'L', 'UNIDAD', 'TERMINADO', 30, 10, 18000, 38000, '/assets/img/chaleco-naranja.png', 'Bodega Principal'],
    ['TEL-001', 'Tela drill azul', 'Rollo de tela drill para confección.', 'TELAS', 'Drill', 'Azul', 'N/A', 'METRO', 'MATERIAL', 500, 100, 12000, 0, null, 'Bodega de materiales'],
    ['HIL-001', 'Hilo resistente', 'Cono de hilo de poliéster.', 'HILOS', 'Poliéster', 'Negro', 'N/A', 'ROLLO', 'MATERIAL', 80, 20, 8000, 0, null, 'Bodega de materiales']
];

async function seed() {
    console.log('Sembrando datos iniciales...');

    for (const user of USERS) {
        const exists = await query('SELECT id FROM users WHERE email = ? LIMIT 1', [user.email]);
        if (exists.length) {
            console.log(`  - Usuario ya existe: ${user.email}`);
            continue;
        }
        const passwordHash = await hashPassword(user.password);
        await query(
            `INSERT INTO users (name, last_name, email, password_hash, role,
                document_type, document_number, phone, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
            [user.name, user.lastName, user.email, passwordHash, user.role,
                user.documentType, user.documentNumber, user.phone]
        );
        console.log(`  - Usuario creado: ${user.email} (${user.role})`);
    }

    for (const supplier of SUPPLIERS) {
        await query(
            `INSERT INTO suppliers (name, nit, contact_name, phone, email, address, supplied_materials, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE name = VALUES(name)`,
            [supplier.name, supplier.nit, supplier.contactName, supplier.phone,
                supplier.email, supplier.address, JSON.stringify(supplier.suppliedMaterials), supplier.notes]
        );
    }
    console.log('  - Proveedores listos');

    for (const product of PRODUCTS) {
        await query(
            `INSERT INTO products (code, name, description, category, material, color, size, unit,
                kind, stock, min_stock, unit_cost, sale_price, image, location)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE name = VALUES(name)`,
            product
        );
    }
    console.log('  - Productos listos');

    console.log('\nSeed completado.');
    await pool.end();
}

seed().catch(async (error) => {
    console.error('Error al sembrar datos:', error.message);
    await pool.end();
    process.exit(1);
});
