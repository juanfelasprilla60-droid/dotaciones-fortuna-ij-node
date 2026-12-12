# Dotaciones Fortuna IJ — Node.js + React

Proyecto nuevo construido desde cero tomando como referencia los proyectos
`BackEnd_`, `FrontEnd_` y `Documentacion_Dotaciones_FortunaIJ-main`.

- **Backend:** Node.js + Express 5 + MySQL 8 (`mysql2`) + JWT.
- **Frontend:** React 19 + Vite + React Router + Bootstrap.
- **Base de datos:** MySQL (se administra con MySQL Workbench).

## Estructura

```
DotacionesFortunaIJ-Node/
├── backend/      API REST (Express + MySQL)
├── frontend/     Aplicación React (Vite)
└── postman/      Colección para probar la API
```

## Módulos

| Módulo | Descripción |
|---|---|
| Auth | Registro, login, renovación de token, perfil y contraseña |
| Usuarios | CRUD de cuentas y roles (solo gerente) |
| Productos | Catálogo, productos terminados y materias primas |
| Proveedores | Registro y administración de proveedores |
| Inventario | Entradas, salidas, ajustes y Kardex |
| Carrito | Gestión del carrito por cliente |
| Pedidos | Checkout, seguimiento, cambios de estado y cancelación |
| PQRS | Peticiones, quejas, reclamos y sugerencias |

La documentación de arranque está en `backend/README.md` y `frontend/README.md`.
Las instrucciones completas para ejecutar el proyecto están en la sección
**Puesta en marcha** al final de este archivo.
