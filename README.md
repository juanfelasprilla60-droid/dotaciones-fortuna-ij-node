# Dotaciones Fortuna IJ — Node.js + React + MySQL

Proyecto nuevo construido desde cero tomando como referencia los proyectos
`BackEnd_`, `FrontEnd_` y `Documentacion_Dotaciones_FortunaIJ-main`.

- **Backend:** Node.js + Express 5 + MySQL 8 (`mysql2`) + JWT + bcrypt.
- **Frontend:** React 19 + Vite + React Router 7 + Bootstrap 5.
- **Base de datos:** MySQL 8 (administrada con MySQL Workbench).
- **Pruebas de API:** colección de Postman lista para importar.

## Estructura

```
DotacionesFortunaIJ-Node/
├── backend/      API REST (Express + MySQL)
├── frontend/     Aplicación React (Vite)
├── postman/      Colección de pruebas de la API
└── package.json  Scripts de conveniencia
```

## Módulos

| Módulo | Descripción |
|---|---|
| Auth | Registro, login, renovación de token, perfil y contraseña |
| Usuarios | CRUD de cuentas y roles (solo gerente) |
| Productos | Catálogo, productos terminados y materias primas |
| Proveedores | Registro y administración de proveedores |
| Inventario | Entradas, salidas, ajustes y Kardex |
| Carrito | Gestión del carrito por cliente con validación de stock |
| Pedidos | Checkout, seguimiento, cambios de estado y cancelación |
| PQRS | Peticiones, quejas, reclamos y sugerencias (incluye anónimas) |

## Requisitos

- Node.js 20 o superior.
- MySQL Server 8 en ejecución (servicio `MySQL80`, puerto `3306`).
- MySQL Workbench (recomendado para crear la base).
- Postman (opcional, para probar la API).

## 1. Crear la base de datos (MySQL Workbench)

1. Abre **MySQL Workbench** y conéctate a tu servidor MySQL 8 (`localhost:3306`).
2. **File → Open SQL Script** y abre `backend/sql/schema.sql`.
3. Ejecuta todo el script (botón ⚡). Se crea la base `dotaciones_fortuna_ij`
   con todas las tablas.
4. **File → Open SQL Script** y abre `backend/sql/seed.sql`. Ejecútalo para
   cargar proveedores, productos y los usuarios demo.
5. Alternativa: con el `.env` configurado, ejecuta `npm run seed` para sembrar
   los datos desde Node (es idempotente).

> Si necesitas recrear la base, `schema.sql` elimina y vuelve a crear las tablas.

## 2. Configurar variables de entorno

### Backend

```bash
cd backend
copy .env.example .env
```

Edita `backend/.env` y ajusta como mínimo:

```env
DB_PASSWORD=tu_contraseña_de_mysql
JWT_SECRET=un_secreto_aleatorio_de_32_o_mas_caracteres
```

El resto de variables ya trae valores por defecto (`PORT=3000`,
`DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USER=root`, `DB_NAME=dotaciones_fortuna_ij`).

### Frontend

```bash
cd frontend
copy .env.example .env
```

`frontend/.env` debe apuntar a la API:

```env
VITE_API_URL=http://localhost:3000/api
```

## 3. Instalar dependencias

Desde la raíz del proyecto:

```bash
npm run install:all
```

O por separado:

```bash
npm --prefix backend install
npm --prefix frontend install
```

## Usuarios de ejemplo

| Rol | Correo | Contraseña |
|---|---|---|
| Gerente general | `gerente@dotacionesfortunaij.com` | `Admin123*` |
| Empleado | `empleado@dotacionesfortunaij.com` | `Admin123*` |
| Cliente | `cliente@dotacionesfortunaij.com` | `Admin123*` |

También puedes crear clientes desde `/registro`.

## Postman

Importa `postman/DotacionesFortunaIJ.postman_collection.json` en Postman.
La colección usa un token por rol (`adminToken`, `empleadoToken`,
`clienteToken`), valida el token antes de cada petición protegida y comprueba
los permisos de cada rol. La guía completa está en `postman/README.md`.

## Documentación

- `backend/README.md`: variables, scripts, endpoints y estructura.
- `frontend/README.md`: scripts, rutas por rol y estructura.
- `postman/README.md`: variables y orden de las pruebas.

## Control de versiones

El repositorio usa una rama y un commit por módulo:

`feat/base-config` · `feat/database` · `feat/auth-users` · `feat/catalog` ·
`feat/inventory` · `feat/cart` · `feat/orders` · `feat/pqrs` ·
`feat/frontend-core` · `feat/postman` · `feat/docs`

Cada rama se integra a `main` con `git merge --no-ff`.

---

## 🚀 Puesta en marcha (resumen)

Requisitos previos: MySQL 8 encendido y la base creada/poblada (paso 1), y los
`.env` configurados (paso 2). Luego, en **dos terminales**:

**Terminal 1 — API:**

```bash
cd C:\xampp\htdocs\PROYECTO\DotacionesFortunaIJ-Node\backend
npm run dev
```

Queda en `http://localhost:3000` (salud: `http://localhost:3000/health`).

**Terminal 2 — Aplicación web:**

```bash
cd C:\xampp\htdocs\PROYECTO\DotacionesFortunaIJ-Node\frontend
npm run dev
```

Abre `http://localhost:5173` e inicia sesión con
`gerente@dotacionesfortunaij.com` / `Admin123*`.

Si aún no instalaste dependencias, ejecuta primero desde la raíz
`npm run install:all`.
