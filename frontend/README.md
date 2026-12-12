# Frontend — Dotaciones Fortuna IJ

Aplicación web en **React 19 + Vite 6 + React Router 7 + Bootstrap 5**.

## Requisitos

- Node.js 20 o superior.
- La API (`backend/`) corriendo en `http://localhost:3000`.

## Instalación

```bash
cd frontend
npm install
```

## Variables de entorno

Copia `.env.example` a `.env`:

```bash
copy .env.example .env
```

```env
VITE_API_URL=http://localhost:3000/api
```

## Scripts

```bash
npm run dev      # desarrollo en http://localhost:5173
npm run build    # compilación de producción en dist/
npm run preview  # previsualiza la compilación
```

## Rutas por rol

### Público

| Ruta | Página |
|---|---|
| `/` | Inicio |
| `/login` | Iniciar sesión |
| `/registro` | Registro de clientes |
| `/recuperar-contrasena` | Solicitar recuperación |
| `/restablecer-contrasena` | Restablecer contraseña |

### Cliente

| Ruta | Página |
|---|---|
| `/catalogo` | Catálogo de productos |
| `/carrito` | Carrito y checkout |
| `/pedidos` | Mis pedidos y seguimiento |
| `/pqrs` | Radicar y consultar PQRS |
| `/cuenta` | Datos personales y contraseña |

### Personal

| Ruta | Roles | Página |
|---|---|---|
| `/admin` | Gerente | Dashboard general |
| `/empleado` | Admin inventario, empleado | Panel de trabajo |
| `/productos` | Personal | Gestión de productos |
| `/inventario` | Personal | Movimientos y Kardex |
| `/proveedores` | Gerente, admin inventario | Gestión de proveedores |
| `/ventas` | Personal | Resumen de ventas |
| `/pedidos-admin` | Personal | Gestión de pedidos |
| `/pqrs-admin` | Gerente, empleado | Bandeja de PQRS |
| `/usuarios` | Gerente | Gestión de usuarios |
| `/perfil` | Personal | Perfil y contraseña |

## Estructura

```
frontend/
├── index.html
├── vite.config.js
├── .env.example
└── src/
    ├── components/     # Layout, rutas protegidas, UI, formulario de perfil
    ├── constants/      # roles y permisos por ruta
    ├── context/        # autenticación (JWT)
    ├── pages/          # Public, Store, Admin, Empleado
    ├── services/       # cliente HTTP
    ├── App.jsx         # rutas
    ├── main.jsx        # arranque
    └── index.css       # estilos
```

## Usuarios de ejemplo

| Rol | Correo | Contraseña |
|---|---|---|
| Gerente general | `gerente@dotacionesfortunaij.com` | `Admin123*` |
| Empleado | `empleado@dotacionesfortunaij.com` | `Admin123*` |
| Cliente | `cliente@dotacionesfortunaij.com` | `Admin123*` |

El token JWT se guarda en `localStorage` con la clave `fortuna_token` y se
renueva automáticamente al recargar la página.
