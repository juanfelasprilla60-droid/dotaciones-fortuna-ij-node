# Backend — API Dotaciones Fortuna IJ

API REST en **Node.js + Express 5 + MySQL 8** con autenticación JWT, inventario,
carrito, pedidos y PQRS.

## Requisitos

- Node.js 20 o superior (probado con Node 26).
- MySQL Server 8 en ejecución (servicio `MySQL80`, puerto `3306`).
- MySQL Workbench (opcional, para administrar la base).

## Instalación

```bash
cd backend
npm install
```

## Base de datos

1. Abre **MySQL Workbench** y conéctate a tu servidor MySQL 8 (`localhost:3306`).
2. Abre `backend/sql/schema.sql` y ejecútalo completo (crea la base
   `dotaciones_fortuna_ij` y todas las tablas).
3. Abre `backend/sql/seed.sql` y ejecútalo (datos de ejemplo y usuarios demo).
4. Alternativa: con el `.env` configurado puedes ejecutar `npm run seed`
   (script idempotente basado en Node).

## Variables de entorno

Copia `.env.example` a `.env` y ajusta los valores:

```bash
copy .env.example .env
```

| Variable | Descripción |
|---|---|
| `PORT` | Puerto de la API (por defecto `3000`). |
| `DB_HOST`, `DB_PORT` | Servidor MySQL (por defecto `127.0.0.1:3306`). |
| `DB_USER`, `DB_PASSWORD` | Credenciales de MySQL. |
| `DB_NAME` | Nombre de la base (`dotaciones_fortuna_ij`). |
| `JWT_SECRET` | Secreto de firma, **mínimo 32 caracteres**. |
| `JWT_EXPIRES_IN` | Vigencia del token (por defecto `1h`). |
| `CORS_ORIGIN` | Origen(es) permitidos del frontend, separados por coma. |
| `RATE_LIMIT_GLOBAL_MAX` | Límite global de peticiones por IP. |
| `RATE_LIMIT_AUTH_MAX` | Límite de intentos en rutas de autenticación. |
| `SEED_GERENTE_*` | Datos del primer gerente creado por `npm run seed`. |

## Scripts

```bash
npm run dev     # servidor con recarga automática
npm start       # servidor en modo normal
npm run seed    # inserta datos iniciales
```

La API queda en `http://localhost:3000` y el chequeo de salud en
`http://localhost:3000/health`.

## Usuarios de ejemplo

| Rol | Correo | Contraseña |
|---|---|---|
| Gerente general | `gerente@dotacionesfortunaij.com` | `Admin123*` |
| Empleado | `empleado@dotacionesfortunaij.com` | `Admin123*` |
| Cliente | `cliente@dotacionesfortunaij.com` | `Admin123*` |

## Endpoints

### Salud

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/health` | Público |

### Autenticación (`/api/auth`)

| Método | Ruta | Acceso |
|---|---|---|
| POST | `/register` | Público (crea clientes) |
| POST | `/login` | Público |
| POST | `/forgot-password` | Público |
| POST | `/reset-password` | Público |
| GET | `/renew-token` | Autenticado |
| GET | `/profile` | Autenticado |
| PATCH | `/profile` | Autenticado |
| PATCH | `/password` | Autenticado |

### Usuarios (`/api/users`, solo `GERENTE_GENERAL`)

`GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/status`, `DELETE /:id`

### Productos (`/api/products`)

- `GET /` y `GET /:id`: catálogo público; el personal ve costos y proveedor.
- `POST /`, `PUT /:id`, `PATCH /:id/restore`, `DELETE /:id`: gerente y administrador de inventario.

### Proveedores (`/api/suppliers`, gerente y administrador de inventario)

`GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/restore`, `DELETE /:id`

### Inventario (`/api/inventory`)

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/movements` | Personal |
| POST | `/movements/entry` | Gerente / admin inventario |
| POST | `/movements/exit` | Gerente / admin inventario |
| POST | `/movements/adjustment` | Gerente / admin inventario |

### Carrito (`/api/cart`, autenticado)

`GET /`, `POST /items`, `PATCH /items/:productId`, `DELETE /items/:productId`, `DELETE /`

### Pedidos (`/api/orders`, autenticado)

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/my` | Cliente (sus pedidos) |
| GET | `/` | Personal |
| GET | `/:id` | Dueño o personal |
| POST | `/` | Checkout del carrito |
| PATCH | `/:id/status` | Personal |
| PATCH | `/:id/cancel` | Dueño (pendiente) o personal |

### PQRS (`/api/pqrs`)

| Método | Ruta | Acceso |
|---|---|---|
| POST | `/` | Público (permite anónimo) o autenticado |
| GET | `/my` | Autenticado |
| PATCH | `/my/:id` | Dueño |
| DELETE | `/my/:id` | Dueño |
| GET | `/` | Gerente / empleado |
| GET | `/:id` | Dueño o personal |
| PATCH | `/:id` | Gerente / empleado |
| DELETE | `/:id` | Gerente / empleado |

## Estructura

```
backend/
├── scripts/seed.js         # datos iniciales
├── sql/schema.sql          # esquema MySQL
├── sql/seed.sql            # datos de ejemplo
└── src/
    ├── config/             # entorno y pool MySQL
    ├── controllers/        # lógica de cada módulo
    ├── middlewares/        # auth, errores, rate limit
    ├── routes/             # definición de rutas
    ├── utils/              # JWT, validaciones, mappers
    ├── app.js              # aplicación Express
    └── index.js            # arranque del servidor
```

## Convenciones de respuesta

- Éxito con datos: `{ "data": ... }`.
- Listados paginados: `{ "items": [], "total": 0, "page": 1, "limit": 20, "pages": 1 }`.
- Error: `{ "msg": "Descripción" }` y, en validaciones, `{ "errors": { campo: "..." } }`.
