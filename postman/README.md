# Colección Postman — Dotaciones Fortuna IJ

Archivo: `DotacionesFortunaIJ.postman_collection.json` (formato Postman v2.1).

## Importar

1. Abre Postman.
2. **Import** → selecciona el archivo JSON.
3. Verifica la variable de colección `baseUrl` (por defecto
   `http://localhost:3000/api`).

## Variables

| Variable | Valor inicial | Uso |
|---|---|---|
| `baseUrl` | `http://localhost:3000/api` | URL de la API |
| `token` | *(vacío)* | Se llena al ejecutar el login |
| `role` | *(vacío)* | Rol del usuario autenticado |
| `gerenteEmail` / `gerentePassword` | credenciales demo | Login gerente |
| `empleadoEmail` | credenciales demo | Login empleado |
| `clienteEmail` / `clientePassword` | credenciales demo | Login cliente |
| `newPassword` | `Admin123*` | Cambio/restablecimiento |
| `resetToken` | *(vacío)* | Se llena al pedir recuperación |
| `userId`, `supplierId`, `productId`, `orderId`, `pqrsId` | `1` | IDs de trabajo |

## Orden recomendado

1. **00 · Salud** — confirma que la API responde.
2. **01 · Auth** — ejecuta `Login gerente` para cargar el token.
3. **02 · Usuarios** — crea un usuario; guarda su `userId`.
4. **03 · Proveedores** — crea un proveedor; guarda su `supplierId`.
5. **04 · Productos** — crea un producto (guarda `productId`).
6. **05 · Inventario** — registra entrada, salida y ajuste.
7. **01 · Auth** → ejecuta `Login cliente` para probar el carrito.
8. **06 · Carrito** → agrega el producto y ajusta cantidades.
9. **07 · Pedidos** — crea el pedido (guarda `orderId`), cambia estado y cancela.
10. **08 · PQRS** — radica, consulta, actualiza y elimina.

> Para las carpetas de usuarios/proveedores/productos/pedidos usa el token del
> **gerente**. Para carrito y pedidos usa el token del **cliente**.

## Notas

- Las pruebas validan los códigos HTTP y guardan automáticamente `token`,
  `userId`, `supplierId`, `productId`, `orderId`, `pqrsId` y `resetToken`.
- En desarrollo, `forgot-password` devuelve `resetToken` para poder probar el
  restablecimiento sin servidor de correo.
- Al cancelar un pedido o cambiar su estado, el backend ajusta el inventario
  automáticamente.
