# Colección Postman — Dotaciones Fortuna IJ

Archivo: `DotacionesFortunaIJ.postman_collection.json` (formato Postman v2.1).
Generador reproducible: `build-collection.mjs`.

## Importar

1. Abre Postman.
2. **Import** → selecciona el archivo JSON.
3. Verifica las variables de colección `baseUrl` y `serverUrl`
   (por defecto `http://localhost:3000/api` y `http://localhost:3000`).

## Tokens por rol

Cada petición protegida envía su propio token y un **script de pre-request**
detiene la petición con un mensaje claro si el token no existe.

| Variable | Rol | Alcance |
|---|---|---|
| `adminToken` | `GERENTE_GENERAL` (administrador) | Acceso total: usuarios, proveedores, productos, inventario, pedidos y PQRS. |
| `empleadoToken` | `EMPLEADO` | Kardex, pedidos y bandeja PQRS. No administra usuarios, productos ni movimientos. |
| `clienteToken` | `CLIENTE` | Catálogo, su carrito, sus pedidos y sus PQRS. |

> El "administrador" del sistema es el rol `GERENTE_GENERAL`.
> `ADMIN_INVENTARIO` comparte los permisos de productos, proveedores e
> inventario, pero no administra usuarios.

## Cómo ejecutar

1. Ejecuta la carpeta **01 · Autenticación y tokens**: los tres login guardan
   `adminToken`, `empleadoToken` y `clienteToken` en las variables de colección.
2. Continúa con las carpetas **02 a 08** en orden (o usa el Collection Runner
   para correr todo).
3. La carpeta **09 · Permisos por rol** comprueba los `200` y `403` esperados.

Si intentas una petición protegida sin haber hecho login, el pre-request falla
indicando qué login ejecutar.

## Orden de las carpetas

| Carpeta | Token | Contenido |
|---|---|---|
| `00 · Salud` | ninguno | `GET /health` en `serverUrl`. |
| `01 · Autenticación y tokens` | público | Registro, tres logins, perfil, contraseña y recuperación. |
| `02 · Usuarios` | `adminToken` | CRUD completo de usuarios. |
| `03 · Proveedores` | `adminToken` | CRUD de proveedores. |
| `04 · Productos` | público + `adminToken` | Catálogo público, catálogo con costos y CRUD. |
| `05 · Inventario` | `empleadoToken` + `adminToken` | Kardex (empleado) y movimientos (administrador). |
| `06 · Carrito` | `clienteToken` | Agregar, actualizar, quitar y vaciar. |
| `07 · Pedidos` | `clienteToken` + `adminToken` | Checkout, detalle, estados y cancelación con restauración de stock. |
| `08 · PQRS` | público + `clienteToken` + `adminToken` | Radicación, PQRS propias y bandeja administrativa. |
| `09 · Permisos por rol` | los tres | Validación de accesos permitidos y denegados. |

## Matriz de permisos

| Recurso | Administrador | Empleado | Cliente |
|---|---|---|---|
| Usuarios | ✅ 200 | ❌ 403 | ❌ 403 |
| Proveedores | ✅ 200 | ❌ 403 | ❌ 403 |
| Crear/editar/desactivar productos | ✅ 200 | ❌ 403 | ❌ 403 |
| Catálogo de productos | ✅ 200 | ✅ 200 | ✅ 200 (público) |
| Kardex | ✅ 200 | ✅ 200 | ❌ 403 |
| Entradas, salidas y ajustes | ✅ 200 | ❌ 403 | ❌ 403 |
| Listar todos los pedidos | ✅ 200 | ✅ 200 | ❌ 403 |
| Cambiar estado de pedido | ✅ 200 | ✅ 200 | ❌ 403 |
| Cancelar pedido | ✅ cualquiera | ✅ cualquiera | ✅ solo el suyo y pendiente |
| Bandeja PQRS / cambiar estado | ✅ 200 | ✅ 200 | ❌ 403 |
| Radicar PQRS | ✅ 200 | ✅ 200 | ✅ 200 (público) |
| Carrito, mis pedidos, mis PQRS | ✅ 200 | ✅ 200 | ✅ 200 |
| Sin token | — | — | ❌ 401 |

## Variables

| Variable | Valor inicial | Uso |
|---|---|---|
| `baseUrl` | `http://localhost:3000/api` | Base de la API. |
| `serverUrl` | `http://localhost:3000` | Raíz del servidor (health). |
| `adminToken` | *(vacío)* | Token del administrador. |
| `empleadoToken` | *(vacío)* | Token del empleado. |
| `clienteToken` | *(vacío)* | Token del cliente. |
| `gerenteEmail` / `gerentePassword` | credenciales demo | Login administrador. |
| `empleadoEmail` / `empleadoPassword` | credenciales demo | Login empleado. |
| `clienteEmail` / `clientePassword` | credenciales demo | Login cliente. |
| `newPassword` | `Admin123*` | Cambio y restablecimiento. |
| `resetToken` | *(vacío)* | Se llena al pedir recuperación. |
| `userId`, `supplierId`, `productId`, `orderId`, `pqrsId` | `1` | IDs de trabajo; se actualizan al crear. |

## Re-ejecución

La colección es idempotente en lo posible:

- Correos, códigos de producto y NIT usan `{{$timestamp}}` para no chocar.
- El pedido se crea y luego se cancela, restaurando el stock.
- El carrito se vacía al inicio de la carpeta 06 y al final de la 07.
- `newPassword` usa el mismo valor que la contraseña demo para no romper el login.

## Regenerar la colección

```bash
node postman/build-collection.mjs
```

## Notas

- En desarrollo, `POST /api/auth/forgot-password` devuelve `resetToken` para
  probar el restablecimiento sin servidor de correo.
- El health check está en `http://localhost:3000/health` (sin `/api`), por eso
  usa la variable `serverUrl`.
- Validada con Newman: **81 peticiones y 99 aserciones en verde**.
