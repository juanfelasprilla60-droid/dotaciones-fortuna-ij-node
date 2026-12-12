#!/usr/bin/env node
/**
 * Genera la colección Postman (v2.1) de Dotaciones Fortuna IJ.
 *
 * Uso:
 *   node postman/build-collection.mjs [ruta-de-salida]
 *
 * Si no se indica ruta, escribe DotacionesFortunaIJ.postman_collection.json
 * junto a este script.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SALIDA = process.argv[2] || resolve(AQUI, 'DotacionesFortunaIJ.postman_collection.json');

const BASE = '{{baseUrl}}';
const SERVER = '{{serverUrl}}';

/** Tokens por rol. El nombre coincide con la variable de colección. */
const ROLES = {
    admin: {
        token: 'adminToken',
        label: 'administrador',
        hint: 'Login administrador (gerente)'
    },
    empleado: {
        token: 'empleadoToken',
        label: 'empleado',
        hint: 'Login empleado'
    },
    cliente: {
        token: 'clienteToken',
        label: 'cliente',
        hint: 'Login cliente'
    }
};

const ROLE_NAMES = {
    admin: 'GERENTE_GENERAL',
    empleado: 'EMPLEADO',
    cliente: 'CLIENTE'
};

/* ------------------------------------------------------------------ */
/* Utilidades de scripts Postman                                       */
/* ------------------------------------------------------------------ */

const statusTest = (code, label) =>
    `pm.test(${JSON.stringify(label)}, () => pm.response.to.have.status(${code}));`;

const statusAny = (codes, label) =>
    `pm.test(${JSON.stringify(label)}, () => pm.expect(pm.response.code).to.be.oneOf(${JSON.stringify(codes)}));`;

const forbiddenTest = (label) => [
    statusTest(403, label),
    'pm.test("Responde con mensaje de acceso denegado", () => pm.expect(pm.response.json()).to.have.property("msg"));'
];

const saveVar = (path, variable) => [
    'const json = pm.response.json();',
    `if (json${path} !== undefined && json${path} !== null) pm.collectionVariables.set(${JSON.stringify(variable)}, json${path});`
];

const loginTests = (roleKey) => {
    const { token, label } = ROLES[roleKey];
    const expectedRole = ROLE_NAMES[roleKey];
    return [
        statusTest(200, 'Login correcto'),
        'const json = pm.response.json();',
        `pm.test('Devuelve token del ${label}', () => pm.expect(json.token).to.be.a('string').and.not.empty);`,
        `pm.test('El rol es ${expectedRole}', () => pm.expect(json.data && json.data.role).to.eql('${expectedRole}'));`,
        `if (json.token) pm.collectionVariables.set('${token}', json.token);`
    ];
};

/* ------------------------------------------------------------------ */
/* Constructores                                                       */
/* ------------------------------------------------------------------ */

function request({ name, description, method, path, role = 'admin', body, tests = [], root = false }) {
    const headers = [];
    if (role !== 'public') {
        headers.push({ key: 'Authorization', value: `Bearer {{${ROLES[role].token}}}` });
    }
    if (body !== undefined) {
        headers.push({ key: 'Content-Type', value: 'application/json' });
    }

    const event = [];
    if (role !== 'public') {
        event.push({
            listen: 'prerequest',
            script: {
                type: 'text/javascript',
                exec: [
                    `// Valida que exista el token de ${ROLES[role].label} antes de llamar a la API.`,
                    `const tokenVar = '${ROLES[role].token}';`,
                    'if (!pm.collectionVariables.get(tokenVar)) {',
                    `    throw new Error('Falta ' + tokenVar + '. Ejecuta primero "01 · Autenticación → ${ROLES[role].hint}".');`,
                    '}'
                ]
            }
        });
    }
    if (tests.length) {
        event.push({ listen: 'test', script: { type: 'text/javascript', exec: tests } });
    }

    return {
        name,
        ...(description ? { description } : {}),
        request: {
            method,
            header: headers,
            url: `${root ? SERVER : BASE}${path}`,
            ...(body !== undefined
                ? {
                    body: {
                        mode: 'raw',
                        raw: JSON.stringify(body, null, 2),
                        options: { raw: { language: 'json' } }
                    }
                }
                : {})
        },
        event
    };
}

function folder(name, description, item) {
    return { name, description, item };
}

/* ------------------------------------------------------------------ */
/* Carpetas                                                            */
/* ------------------------------------------------------------------ */

const salud = folder(
    '00 · Salud',
    'Verificación básica de que la API responde. Endpoint público, no requiere token.',
    [
        request({
            name: 'Health check',
            description: 'Público. Confirma que el servidor está arriba.',
            method: 'GET',
            path: '/health',
            role: 'public',
            root: true,
            tests: [statusTest(200, 'Servidor disponible')]
        })
    ]
);

const auth = folder(
    '01 · Autenticación y tokens',
    [
        'Genera los tres tokens que usan las demás carpetas:',
        '- **adminToken** → `GERENTE_GENERAL` (administrador, acceso total).',
        '- **empleadoToken** → `EMPLEADO` (inventario de lectura, pedidos y PQRS).',
        '- **clienteToken** → `CLIENTE` (solo catálogo, su carrito, sus pedidos y sus PQRS).',
        '',
        'Ejecuta primero los tres login. Cada petición protegida verifica que su token exista antes de llamar a la API.'
    ].join('\n'),
    [
        request({
            name: 'Registrar cliente (público)',
            description: 'Público. Crea un cliente nuevo con un correo único.',
            method: 'POST',
            path: '/auth/register',
            role: 'public',
            body: {
                name: 'Cliente',
                lastName: 'Prueba',
                email: 'cliente.prueba.{{$timestamp}}@fortunaij.com',
                password: 'Cliente123*',
                phone: '3000000009'
            },
            tests: [statusTest(201, 'Cliente registrado')]
        }),
        request({
            name: 'Login administrador (gerente)',
            description: 'Público. Guarda adminToken y valida el rol GERENTE_GENERAL.',
            method: 'POST',
            path: '/auth/login',
            role: 'public',
            body: { email: '{{gerenteEmail}}', password: '{{gerentePassword}}' },
            tests: loginTests('admin')
        }),
        request({
            name: 'Login empleado',
            description: 'Público. Guarda empleadoToken y valida el rol EMPLEADO.',
            method: 'POST',
            path: '/auth/login',
            role: 'public',
            body: { email: '{{empleadoEmail}}', password: '{{empleadoPassword}}' },
            tests: loginTests('empleado')
        }),
        request({
            name: 'Login cliente',
            description: 'Público. Guarda clienteToken y valida el rol CLIENTE.',
            method: 'POST',
            path: '/auth/login',
            role: 'public',
            body: { email: '{{clienteEmail}}', password: '{{clientePassword}}' },
            tests: loginTests('cliente')
        }),
        request({
            name: 'Renovar token del administrador',
            description: 'Cualquier usuario autenticado renueva su propio token.',
            method: 'GET',
            path: '/auth/renew-token',
            role: 'admin',
            tests: [
                statusTest(200, 'Token renovado'),
                ...saveVar('.token', 'adminToken')
            ]
        }),
        request({
            name: 'Perfil del administrador',
            description: 'Cualquier usuario autenticado consulta su propio perfil.',
            method: 'GET',
            path: '/auth/profile',
            role: 'admin',
            tests: [statusTest(200, 'Perfil obtenido')]
        }),
        request({
            name: 'Actualizar perfil del administrador',
            description: 'Cualquier usuario autenticado actualiza sus propios datos.',
            method: 'PATCH',
            path: '/auth/profile',
            role: 'admin',
            body: {
                name: 'Gerente',
                lastName: 'General',
                phone: '3000000000',
                documentType: 'CC',
                documentNumber: '1000000000'
            },
            tests: [statusTest(200, 'Perfil actualizado')]
        }),
        request({
            name: 'Cambiar contraseña del administrador',
            description: 'Cualquier usuario autenticado cambia su contraseña. Mantén newPassword igual para no romper el login.',
            method: 'PATCH',
            path: '/auth/password',
            role: 'admin',
            body: {
                currentPassword: '{{gerentePassword}}',
                newPassword: '{{newPassword}}'
            },
            tests: [statusTest(200, 'Contraseña actualizada')]
        }),
        request({
            name: 'Solicitar recuperación (público)',
            description: 'Público. En desarrollo devuelve resetToken para probar el flujo sin correo.',
            method: 'POST',
            path: '/auth/forgot-password',
            role: 'public',
            body: { email: '{{gerenteEmail}}' },
            tests: [
                statusTest(200, 'Solicitud procesada'),
                ...saveVar('.resetToken', 'resetToken')
            ]
        }),
        request({
            name: 'Restablecer contraseña (público)',
            description: 'Público. Usa el resetToken guardado por la petición anterior.',
            method: 'POST',
            path: '/auth/reset-password',
            role: 'public',
            body: { token: '{{resetToken}}', password: '{{newPassword}}' },
            tests: [statusTest(200, 'Contraseña restablecida')]
        })
    ]
);

const usuarios = folder(
    '02 · Usuarios — solo administrador',
    'Requiere **adminToken** (`GERENTE_GENERAL`). El empleado y el cliente reciben 403; se comprueba en la carpeta 09.',
    [
        request({
            name: 'Listar usuarios',
            method: 'GET',
            path: '/users?limit=50&status=all',
            role: 'admin',
            tests: [statusTest(200, 'Listado obtenido')]
        }),
        request({
            name: 'Crear usuario',
            description: 'Crea un empleado nuevo con correo único y guarda userId.',
            method: 'POST',
            path: '/users',
            role: 'admin',
            body: {
                name: 'Nuevo',
                lastName: 'Usuario',
                email: 'nuevo.usuario.{{$timestamp}}@fortunaij.com',
                password: 'Usuario123*',
                role: 'EMPLEADO',
                documentType: 'CC',
                documentNumber: 'CC-{{$timestamp}}',
                phone: '3000000003'
            },
            tests: [statusTest(201, 'Usuario creado'), ...saveVar('.data.id', 'userId')]
        }),
        request({
            name: 'Obtener usuario',
            method: 'GET',
            path: '/users/{{userId}}',
            role: 'admin',
            tests: [statusTest(200, 'Usuario obtenido')]
        }),
        request({
            name: 'Actualizar usuario',
            method: 'PUT',
            path: '/users/{{userId}}',
            role: 'admin',
            body: { name: 'Nuevo', lastName: 'Usuario', phone: '3000000004' },
            tests: [statusTest(200, 'Usuario actualizado')]
        }),
        request({
            name: 'Cambiar estado de usuario',
            method: 'PATCH',
            path: '/users/{{userId}}/status',
            role: 'admin',
            body: { status: false },
            tests: [statusTest(200, 'Estado actualizado')]
        }),
        request({
            name: 'Eliminar (desactivar) usuario',
            method: 'DELETE',
            path: '/users/{{userId}}',
            role: 'admin',
            tests: [statusTest(200, 'Usuario desactivado')]
        })
    ]
);

const proveedores = folder(
    '03 · Proveedores — administrador',
    'Requiere **adminToken** (`GERENTE_GENERAL`). `ADMIN_INVENTARIO` también puede; el empleado y el cliente reciben 403.',
    [
        request({
            name: 'Listar proveedores',
            method: 'GET',
            path: '/suppliers?limit=50&status=all',
            role: 'admin',
            tests: [statusTest(200, 'Listado obtenido')]
        }),
        request({
            name: 'Crear proveedor',
            description: 'Usa NIT único y guarda supplierId.',
            method: 'POST',
            path: '/suppliers',
            role: 'admin',
            body: {
                name: 'Proveedor de prueba',
                nit: '900-{{$timestamp}}',
                contactName: 'Contacto Prueba',
                phone: '3001112233',
                email: 'proveedor.{{$timestamp}}@prueba.com',
                address: 'Calle 1 # 2-3',
                suppliedMaterials: ['TELAS', 'HILOS'],
                notes: 'Creado desde Postman'
            },
            tests: [statusTest(201, 'Proveedor creado'), ...saveVar('.data.id', 'supplierId')]
        }),
        request({
            name: 'Obtener proveedor',
            method: 'GET',
            path: '/suppliers/{{supplierId}}',
            role: 'admin',
            tests: [statusTest(200, 'Proveedor obtenido')]
        }),
        request({
            name: 'Actualizar proveedor',
            method: 'PUT',
            path: '/suppliers/{{supplierId}}',
            role: 'admin',
            body: { contactName: 'Contacto Actualizado', phone: '3001112244' },
            tests: [statusTest(200, 'Proveedor actualizado')]
        }),
        request({
            name: 'Reactivar proveedor',
            method: 'PATCH',
            path: '/suppliers/{{supplierId}}/restore',
            role: 'admin',
            tests: [statusTest(200, 'Proveedor reactivado')]
        }),
        request({
            name: 'Desactivar proveedor',
            method: 'DELETE',
            path: '/suppliers/{{supplierId}}',
            role: 'admin',
            tests: [statusTest(200, 'Proveedor desactivado')]
        })
    ]
);

const productos = folder(
    '04 · Productos',
    [
        'El catálogo (`GET /products`) es **público**, pero si se envía un token de personal incluye costos y proveedor.',
        'Crear, editar y desactivar requiere **adminToken** (`GERENTE_GENERAL` o `ADMIN_INVENTARIO`).',
        'El producto creado se desactiva y se vuelve a reactivar para que las carpetas de inventario y carrito lo puedan usar.'
    ].join('\n'),
    [
        request({
            name: 'Catálogo público (sin token)',
            description: 'Público. No envía Authorization.',
            method: 'GET',
            path: '/products?limit=12',
            role: 'public',
            tests: [statusTest(200, 'Catálogo obtenido')]
        }),
        request({
            name: 'Catálogo autenticado como administrador',
            description: 'Con token de personal, la respuesta incluye costos internos.',
            method: 'GET',
            path: '/products?limit=5',
            role: 'admin',
            tests: [statusTest(200, 'Catálogo con costos obtenido')]
        }),
        request({
            name: 'Listar productos (interno)',
            description: 'Guarda un productId existente como respaldo.',
            method: 'GET',
            path: '/products?limit=50&status=all',
            role: 'admin',
            tests: [statusTest(200, 'Listado interno obtenido'), ...saveVar('.items[0].id', 'productId')]
        }),
        request({
            name: 'Crear producto',
            description: 'Crea un producto terminado activo y guarda productId.',
            method: 'POST',
            path: '/products',
            role: 'admin',
            body: {
                code: 'CAM-{{$timestamp}}',
                name: 'Camisa de prueba',
                kind: 'TERMINADO',
                category: 'CAMISAS',
                material: 'Drill',
                color: 'Azul',
                size: 'M',
                unit: 'UNIDAD',
                stock: 10,
                minStock: 3,
                unitPrice: 30000,
                salePrice: 55000,
                description: 'Producto creado desde Postman',
                location: 'Bodega Principal'
            },
            tests: [statusTest(201, 'Producto creado'), ...saveVar('.data.id', 'productId')]
        }),
        request({
            name: 'Obtener producto',
            method: 'GET',
            path: '/products/{{productId}}',
            role: 'admin',
            tests: [statusTest(200, 'Producto obtenido')]
        }),
        request({
            name: 'Actualizar producto',
            method: 'PUT',
            path: '/products/{{productId}}',
            role: 'admin',
            body: { name: 'Camisa de prueba actualizada', salePrice: 60000 },
            tests: [statusTest(200, 'Producto actualizado')]
        }),
        request({
            name: 'Desactivar producto',
            method: 'DELETE',
            path: '/products/{{productId}}',
            role: 'admin',
            tests: [statusTest(200, 'Producto desactivado')]
        }),
        request({
            name: 'Reactivar producto',
            description: 'Se deja activo para poder agregarlo al carrito en la carpeta 06.',
            method: 'PATCH',
            path: '/products/{{productId}}/restore',
            role: 'admin',
            tests: [statusTest(200, 'Producto reactivado')]
        })
    ]
);

const inventario = folder(
    '05 · Inventario',
    [
        '- **Kardex** (`GET /inventory/movements`): `GERENTE_GENERAL`, `ADMIN_INVENTARIO` y `EMPLEADO`.',
        '- **Entradas, salidas y ajustes**: solo `GERENTE_GENERAL` y `ADMIN_INVENTARIO`.',
        'El cliente no tiene acceso (403) y el empleado solo puede leer (403 al escribir); se comprueba en la carpeta 09.'
    ].join('\n'),
    [
        request({
            name: 'Listar movimientos (Kardex) con empleado',
            description: 'El empleado sí puede consultar el Kardex.',
            method: 'GET',
            path: '/inventory/movements?limit=50',
            role: 'empleado',
            tests: [statusTest(200, 'Kardex obtenido')]
        }),
        request({
            name: 'Registrar entrada (administrador)',
            method: 'POST',
            path: '/inventory/movements/entry',
            role: 'admin',
            body: {
                productId: '{{productId}}',
                quantity: 5,
                unitCost: 30000,
                reason: 'Compra de prueba',
                referenceDocument: 'FAC-001'
            },
            tests: [statusTest(201, 'Entrada registrada')]
        }),
        request({
            name: 'Registrar salida (administrador)',
            method: 'POST',
            path: '/inventory/movements/exit',
            role: 'admin',
            body: {
                productId: '{{productId}}',
                quantity: 1,
                reason: 'Salida de prueba',
                referenceDocument: 'SAL-001'
            },
            tests: [statusTest(201, 'Salida registrada')]
        }),
        request({
            name: 'Registrar ajuste (administrador)',
            method: 'POST',
            path: '/inventory/movements/adjustment',
            role: 'admin',
            body: {
                productId: '{{productId}}',
                newStock: 20,
                reason: 'Ajuste por conteo físico'
            },
            tests: [statusTest(201, 'Ajuste registrado')]
        })
    ]
);

const carrito = folder(
    '06 · Carrito — cliente',
    'Requiere **clienteToken**. Cualquier usuario autenticado tiene su propio carrito, pero aquí se prueba el del cliente. Deja un producto para crear el pedido en la carpeta 07.',
    [
        request({
            name: 'Ver carrito',
            method: 'GET',
            path: '/cart',
            role: 'cliente',
            tests: [statusTest(200, 'Carrito obtenido')]
        }),
        request({
            name: 'Vaciar carrito',
            description: 'Deja el carrito limpio antes de la prueba.',
            method: 'DELETE',
            path: '/cart',
            role: 'cliente',
            tests: [statusTest(200, 'Carrito vaciado')]
        }),
        request({
            name: 'Agregar producto al carrito',
            method: 'POST',
            path: '/cart/items',
            role: 'cliente',
            body: { productId: '{{productId}}', quantity: 1 },
            tests: [statusTest(201, 'Producto agregado')]
        }),
        request({
            name: 'Actualizar cantidad',
            method: 'PATCH',
            path: '/cart/items/{{productId}}',
            role: 'cliente',
            body: { quantity: 2 },
            tests: [statusTest(200, 'Cantidad actualizada')]
        }),
        request({
            name: 'Quitar producto del carrito',
            method: 'DELETE',
            path: '/cart/items/{{productId}}',
            role: 'cliente',
            tests: [statusTest(200, 'Producto quitado')]
        }),
        request({
            name: 'Agregar producto para el pedido',
            description: 'Vuelve a agregar el producto; la carpeta 07 lo usará en el checkout.',
            method: 'POST',
            path: '/cart/items',
            role: 'cliente',
            body: { productId: '{{productId}}', quantity: 2 },
            tests: [statusTest(201, 'Producto agregado para el pedido')]
        })
    ]
);

const pedidos = folder(
    '07 · Pedidos',
    [
        '- El **cliente** crea su pedido, consulta los suyos y ve su detalle.',
        '- El **administrador** lista todos los pedidos, cambia estados y cancela (restaura stock).',
        '- El cliente no puede listar todos los pedidos ni cambiar estados (403, ver carpeta 09).'
    ].join('\n'),
    [
        request({
            name: 'Mis pedidos (cliente)',
            method: 'GET',
            path: '/orders/my',
            role: 'cliente',
            tests: [statusTest(200, 'Pedidos del cliente obtenidos')]
        }),
        request({
            name: 'Crear pedido (checkout del cliente)',
            description: 'Convierte el carrito en pedido y guarda orderId.',
            method: 'POST',
            path: '/orders',
            role: 'cliente',
            body: {
                shippingAddress: {
                    receiverName: 'Cliente Demo',
                    phone: '3000000000',
                    address: 'Calle 10 # 20-30',
                    city: 'Bogotá',
                    department: 'Cundinamarca',
                    details: 'Apartamento 101'
                },
                notes: 'Pedido de prueba desde Postman'
            },
            tests: [statusTest(201, 'Pedido creado'), ...saveVar('.data.id', 'orderId')]
        }),
        request({
            name: 'Obtener mi pedido (cliente dueño)',
            method: 'GET',
            path: '/orders/{{orderId}}',
            role: 'cliente',
            tests: [statusTest(200, 'Pedido propio obtenido')]
        }),
        request({
            name: 'Obtener pedido como administrador',
            method: 'GET',
            path: '/orders/{{orderId}}',
            role: 'admin',
            tests: [statusTest(200, 'Pedido obtenido por el administrador')]
        }),
        request({
            name: 'Listar todos los pedidos (administrador)',
            method: 'GET',
            path: '/orders?limit=50&status=all',
            role: 'admin',
            tests: [statusTest(200, 'Listado de pedidos obtenido')]
        }),
        request({
            name: 'Cambiar estado a CONFIRMADO (administrador)',
            method: 'PATCH',
            path: '/orders/{{orderId}}/status',
            role: 'admin',
            body: { status: 'CONFIRMADO', note: 'Confirmado desde Postman' },
            tests: [statusTest(200, 'Estado actualizado')]
        }),
        request({
            name: 'Cancelar pedido (administrador)',
            description: 'Cancela el pedido y restaura el stock automáticamente.',
            method: 'PATCH',
            path: '/orders/{{orderId}}/cancel',
            role: 'admin',
            body: { reason: 'Cancelado desde Postman' },
            tests: [statusTest(200, 'Pedido cancelado')]
        }),
        request({
            name: 'Vaciar carrito (limpieza)',
            method: 'DELETE',
            path: '/cart',
            role: 'cliente',
            tests: [statusTest(200, 'Carrito limpio')]
        })
    ]
);

const pqrs = folder(
    '08 · PQRS',
    [
        '- **Radicar** es público (permite anónimo) o autenticado.',
        '- El **cliente** consulta, edita y elimina solo sus propias solicitudes.',
        '- La **bandeja completa**, el cambio de estado y el borrado de cualquier PQRS son para `GERENTE_GENERAL` y `EMPLEADO`.'
    ].join('\n'),
    [
        request({
            name: 'Radicar PQRS (cliente)',
            description: 'Autenticado como cliente; guarda pqrsId.',
            method: 'POST',
            path: '/pqrs',
            role: 'cliente',
            body: {
                type: 'peticion',
                subject: 'Solicitud de prueba',
                description: 'Descripción de la solicitud creada desde Postman.',
                anonymous: false
            },
            tests: [statusTest(201, 'PQRS radicada'), ...saveVar('.data.id', 'pqrsId')]
        }),
        request({
            name: 'Radicar PQRS (anónima, pública)',
            method: 'POST',
            path: '/pqrs',
            role: 'public',
            body: {
                type: 'sugerencia',
                subject: 'Sugerencia anónima',
                description: 'Sugerencia radicada sin iniciar sesión desde Postman.',
                anonymous: true,
                contactEmail: 'anonimo@fortunaij.com'
            },
            tests: [statusTest(201, 'PQRS anónima radicada')]
        }),
        request({
            name: 'Mis PQRS (cliente)',
            method: 'GET',
            path: '/pqrs/my',
            role: 'cliente',
            tests: [statusTest(200, 'PQRS del cliente obtenidas')]
        }),
        request({
            name: 'Actualizar mi PQRS (cliente)',
            method: 'PATCH',
            path: '/pqrs/my/{{pqrsId}}',
            role: 'cliente',
            body: {
                subject: 'Solicitud actualizada',
                description: 'Descripción actualizada desde Postman.'
            },
            tests: [statusTest(200, 'PQRS actualizada')]
        }),
        request({
            name: 'Obtener mi PQRS (cliente dueño)',
            method: 'GET',
            path: '/pqrs/{{pqrsId}}',
            role: 'cliente',
            tests: [statusTest(200, 'PQRS propia obtenida')]
        }),
        request({
            name: 'Listar PQRS (administrador)',
            method: 'GET',
            path: '/pqrs?limit=50',
            role: 'admin',
            tests: [statusTest(200, 'Bandeja obtenida')]
        }),
        request({
            name: 'Cambiar estado de PQRS (administrador)',
            method: 'PATCH',
            path: '/pqrs/{{pqrsId}}',
            role: 'admin',
            body: { status: 'en_revision' },
            tests: [statusTest(200, 'Estado actualizado')]
        }),
        request({
            name: 'Eliminar PQRS (administrador)',
            method: 'DELETE',
            path: '/pqrs/{{pqrsId}}',
            role: 'admin',
            tests: [statusTest(200, 'PQRS eliminada')]
        })
    ]
);

const permisos = folder(
    '09 · Permisos por rol (200 vs 403)',
    [
        'Valida los límites reales del backend. Ejecuta antes las carpetas 01–08.',
        '',
        '| Recurso | Administrador | Empleado | Cliente |',
        '|---|---|---|---|',
        '| Usuarios | 200 | 403 | 403 |',
        '| Proveedores | 200 | 403 | 403 |',
        '| Crear/editar productos | 200 | 403 | 403 |',
        '| Kardex | 200 | 200 | 403 |',
        '| Entradas/salidas/ajustes | 200 | 403 | 403 |',
        '| Listar todos los pedidos | 200 | 200 | 403 |',
        '| Cambiar estado de pedido | 200 | 200 | 403 |',
        '| Bandeja PQRS / cambio de estado | 200 | 200 | 403 |',
        '| Carrito, mis pedidos y mis PQRS | 200 | 200 | 200 |',
        '',
        'Las peticiones sin token deben responder 401.'
    ].join('\n'),
    [
        /* Administrador: todo permitido */
        request({
            name: 'Administrador: usuarios permitido (200)',
            method: 'GET',
            path: '/users?limit=5&status=all',
            role: 'admin',
            tests: [statusTest(200, 'Administrador consulta usuarios')]
        }),
        request({
            name: 'Administrador: proveedores permitido (200)',
            method: 'GET',
            path: '/suppliers?limit=5&status=all',
            role: 'admin',
            tests: [statusTest(200, 'Administrador consulta proveedores')]
        }),
        request({
            name: 'Administrador: Kardex permitido (200)',
            method: 'GET',
            path: '/inventory/movements?limit=5',
            role: 'admin',
            tests: [statusTest(200, 'Administrador consulta Kardex')]
        }),
        request({
            name: 'Administrador: pedidos permitido (200)',
            method: 'GET',
            path: '/orders?limit=5&status=all',
            role: 'admin',
            tests: [statusTest(200, 'Administrador lista pedidos')]
        }),
        request({
            name: 'Administrador: bandeja PQRS permitida (200)',
            method: 'GET',
            path: '/pqrs?limit=5',
            role: 'admin',
            tests: [statusTest(200, 'Administrador consulta PQRS')]
        }),

        /* Empleado: lectura operativa, sin administración */
        request({
            name: 'Empleado: Kardex permitido (200)',
            method: 'GET',
            path: '/inventory/movements?limit=5',
            role: 'empleado',
            tests: [statusTest(200, 'Empleado consulta Kardex')]
        }),
        request({
            name: 'Empleado: pedidos permitido (200)',
            method: 'GET',
            path: '/orders?limit=5&status=all',
            role: 'empleado',
            tests: [statusTest(200, 'Empleado lista pedidos')]
        }),
        request({
            name: 'Empleado: bandeja PQRS permitida (200)',
            method: 'GET',
            path: '/pqrs?limit=5',
            role: 'empleado',
            tests: [statusTest(200, 'Empleado consulta PQRS')]
        }),
        request({
            name: 'Empleado: usuarios denegado (403)',
            method: 'GET',
            path: '/users?limit=5',
            role: 'empleado',
            tests: forbiddenTest('Empleado no administra usuarios')
        }),
        request({
            name: 'Empleado: crear producto denegado (403)',
            method: 'POST',
            path: '/products',
            role: 'empleado',
            body: {},
            tests: forbiddenTest('Empleado no crea productos')
        }),
        request({
            name: 'Empleado: movimiento de inventario denegado (403)',
            method: 'POST',
            path: '/inventory/movements/entry',
            role: 'empleado',
            body: {},
            tests: forbiddenTest('Empleado no registra movimientos')
        }),

        /* Cliente: solo sus recursos */
        request({
            name: 'Cliente: su carrito permitido (200)',
            method: 'GET',
            path: '/cart',
            role: 'cliente',
            tests: [statusTest(200, 'Cliente consulta su carrito')]
        }),
        request({
            name: 'Cliente: sus pedidos permitido (200)',
            method: 'GET',
            path: '/orders/my',
            role: 'cliente',
            tests: [statusTest(200, 'Cliente consulta sus pedidos')]
        }),
        request({
            name: 'Cliente: sus PQRS permitido (200)',
            method: 'GET',
            path: '/pqrs/my',
            role: 'cliente',
            tests: [statusTest(200, 'Cliente consulta sus PQRS')]
        }),
        request({
            name: 'Cliente: detalle de su pedido permitido (200)',
            method: 'GET',
            path: '/orders/{{orderId}}',
            role: 'cliente',
            tests: [statusTest(200, 'Cliente consulta su pedido')]
        }),
        request({
            name: 'Cliente: usuarios denegado (403)',
            method: 'GET',
            path: '/users?limit=5',
            role: 'cliente',
            tests: forbiddenTest('Cliente no administra usuarios')
        }),
        request({
            name: 'Cliente: proveedores denegado (403)',
            method: 'GET',
            path: '/suppliers?limit=5',
            role: 'cliente',
            tests: forbiddenTest('Cliente no consulta proveedores')
        }),
        request({
            name: 'Cliente: listar todos los pedidos denegado (403)',
            method: 'GET',
            path: '/orders?limit=5',
            role: 'cliente',
            tests: forbiddenTest('Cliente no lista todos los pedidos')
        }),
        request({
            name: 'Cliente: crear producto denegado (403)',
            method: 'POST',
            path: '/products',
            role: 'cliente',
            body: {},
            tests: forbiddenTest('Cliente no crea productos')
        }),
        request({
            name: 'Cliente: inventario denegado (403)',
            method: 'GET',
            path: '/inventory/movements?limit=5',
            role: 'cliente',
            tests: forbiddenTest('Cliente no consulta inventario')
        }),
        request({
            name: 'Cliente: bandeja PQRS denegada (403)',
            method: 'GET',
            path: '/pqrs?limit=5',
            role: 'cliente',
            tests: forbiddenTest('Cliente no consulta la bandeja PQRS')
        }),
        request({
            name: 'Cliente: cambiar estado de pedido denegado (403)',
            method: 'PATCH',
            path: '/orders/{{orderId}}/status',
            role: 'cliente',
            body: { status: 'CONFIRMADO' },
            tests: forbiddenTest('Cliente no cambia estados de pedidos')
        }),
        request({
            name: 'Cliente: cambiar estado de PQRS denegado (403)',
            method: 'PATCH',
            path: '/pqrs/{{pqrsId}}',
            role: 'cliente',
            body: { status: 'en_revision' },
            tests: forbiddenTest('Cliente no cambia estados de PQRS')
        }),

        /* Sin token */
        request({
            name: 'Sin token: acceso denegado (401)',
            description: 'Sin Authorization, un endpoint protegido responde 401.',
            method: 'GET',
            path: '/users?limit=5',
            role: 'public',
            tests: [
                statusTest(401, 'Sin token no se puede entrar'),
                'pm.test("Responde con mensaje de error", () => pm.expect(pm.response.json()).to.have.property("msg"));'
            ]
        })
    ]
);

/* ------------------------------------------------------------------ */
/* Colección                                                           */
/* ------------------------------------------------------------------ */

const descripcion = [
    'Colección de pruebas de la API **Dotaciones Fortuna IJ** (Node.js + MySQL).',
    '',
    '## Tokens por rol',
    '| Variable | Rol | Alcance |',
    '|---|---|---|',
    '| `adminToken` | `GERENTE_GENERAL` | Acceso total: usuarios, proveedores, productos, inventario, pedidos y PQRS. |',
    '| `empleadoToken` | `EMPLEADO` | Kardex, pedidos y bandeja PQRS. No administra usuarios, productos ni movimientos. |',
    '| `clienteToken` | `CLIENTE` | Catálogo, su carrito, sus pedidos y sus PQRS. |',
    '',
    '## Cómo funciona',
    '1. Ejecuta **01 · Autenticación** para generar los tres tokens.',
    '2. Cada petición protegida envía `Authorization: Bearer {{token-del-rol}}`.',
    '3. Un script de **pre-request** detiene la petición con un mensaje claro si falta el token.',
    '4. La carpeta **09 · Permisos por rol** valida los 200 y 403 esperados para cada rol.',
    '',
    '> Los endpoints públicos (`/health`, login, registro, recuperación de contraseña, catálogo y PQRS anónima) no envían token.',
    '',
    'La colección se puede regenerar con `node postman/build-collection.mjs`.'
].join('\n');

const collection = {
    info: {
        name: 'Dotaciones Fortuna IJ — API',
        description: descripcion,
        schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'
    },
    variable: [
        { key: 'baseUrl', value: 'http://localhost:3000/api' },
        { key: 'serverUrl', value: 'http://localhost:3000' },
        { key: 'adminToken', value: '' },
        { key: 'empleadoToken', value: '' },
        { key: 'clienteToken', value: '' },
        { key: 'gerenteEmail', value: 'gerente@dotacionesfortunaij.com' },
        { key: 'gerentePassword', value: 'Admin123*' },
        { key: 'empleadoEmail', value: 'empleado@dotacionesfortunaij.com' },
        { key: 'empleadoPassword', value: 'Admin123*' },
        { key: 'clienteEmail', value: 'cliente@dotacionesfortunaij.com' },
        { key: 'clientePassword', value: 'Admin123*' },
        { key: 'newPassword', value: 'Admin123*' },
        { key: 'resetToken', value: '' },
        { key: 'userId', value: '1' },
        { key: 'supplierId', value: '1' },
        { key: 'productId', value: '1' },
        { key: 'orderId', value: '1' },
        { key: 'pqrsId', value: '1' }
    ],
    item: [salud, auth, usuarios, proveedores, productos, inventario, carrito, pedidos, pqrs, permisos]
};

writeFileSync(SALIDA, JSON.stringify(collection, null, 2) + '\n', 'utf8');

const count = (items) => items.reduce((total, item) => total + (item.item ? count(item.item) : 1), 0);
console.log(`Colección generada: ${SALIDA}`);
console.log(`Carpetas: ${collection.item.length} · Peticiones: ${count(collection.item)} · Variables: ${collection.variable.length}`);
