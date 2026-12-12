# AGENTS.md — Instrucciones del proyecto

## Alcance

- Este repositorio es **DotacionesFortunaIJ-Node**, ubicado en
  `C:\xampp\htdocs\PROYECTO\DotacionesFortunaIJ-Node`.
- Trabaja siempre dentro de esta carpeta cuando la sesión trate sobre este proyecto.
- Responde en **español**.
- No modifiques los proyectos de referencia `BackEnd_`, `FrontEnd_` ni
  `Documentacion_Dotaciones_FortunaIJ-main`; solo se usan como consulta.

## Git: obligatorio en cada tarea

El usuario quiere versionamiento continuo y publicado en GitHub. **Cada
solicitud debe terminar con commits y push**, sin dejar cambios solo locales.

### 1. Antes de empezar

```bash
git status
git branch --show-current
```

- Parte de `main` limpio. Si hay cambios sin commitear, pregúntale al usuario
  antes de sobrescribirlos.

### 2. Crea una rama por cada tema

Usa un nombre descriptivo según el tipo de trabajo:

- `feat/<tema>` → nueva funcionalidad.
- `fix/<tema>` → corrección de errores.
- `docs/<tema>` → documentación.
- `chore/<tema>` → configuración, dependencias o mantenimiento.
- `postman/<tema>` → cambios exclusivos de la colección Postman.

```bash
git checkout -b feat/nombre-corto
```

### 3. Commits pequeños y en español

Formato **Conventional Commits**:

```
feat(orders): agregar cancelacion con restauracion de stock
fix(auth): validar expiracion del token
docs(readme): documentar variables de entorno
chore(deps): actualizar vite a la version 6
```

- Un commit por cambio lógico; evita mezclar temas.
- No comitees archivos generados o temporales (`node_modules/`, `dist/`).
- **Nunca** comitees `.env` ni secretos. Solo `.env.example`.

### 4. Verifica antes de integrar

- Backend: el servidor debe importar/arrancar sin errores.
- Frontend: `npm run build` debe compilar.
- Si cambió la API, actualiza la colección Postman con
  `node postman/build-collection.mjs` y valídala con
  `npx newman run postman/DotacionesFortunaIJ.postman_collection.json`.
- Si hay base de datos de por medio, deja la base en estado limpio
  (`backend/sql/schema.sql` + `backend/sql/seed.sql`) tras las pruebas.

### 5. Integra a `main` con merge explícito

```bash
git checkout main
git merge --no-ff <rama> -m "merge: <descripcion>"
```

- No hagas `fast-forward`; se conserva la rama en el historial.
- No reescribas el historial de `main` ni uses `git push --force` sobre `main`.

### 6. Sube siempre a GitHub

Al terminar **cada tarea**, publica todo:

```bash
git push origin main
git push origin --all
```

- Remoto: `https://github.com/juanfelasprilla60-droid/dotaciones-fortuna-ij-node`
- Si `gh` no tiene sesión iniciada, pide al usuario autenticarse con
  `gh auth login` antes de continuar.
- Confirma al final que `main` local y `origin/main` apuntan al mismo commit.

### 7. Informa al usuario

Al cerrar la tarea, indica brevemente:

- Rama creada.
- Commits realizados (hash y mensaje).
- Confirmación del push a GitHub.

## Comandos del proyecto

### Backend

```bash
cd backend
npm install
npm run dev      # API en http://localhost:3000
npm start
npm run seed
```

- Salud: `http://localhost:3000/health`.
- Variables en `backend/.env` (ignorado por git). `JWT_SECRET` mínimo 32 caracteres.

### Frontend

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
npm run build
```

- Variable `VITE_API_URL=http://localhost:3000/api` en `frontend/.env`.

### Base de datos

- Motor: **MySQL 8** (`MySQL80`, puerto 3306).
- Esquema: `backend/sql/schema.sql`.
- Datos demo: `backend/sql/seed.sql`.
- No uses el `mysql.exe` de XAMPP (MariaDB) contra MySQL 8.

### Postman

- Colección: `postman/DotacionesFortunaIJ.postman_collection.json`.
- Generador: `postman/build-collection.mjs`.
- Guía: `postman/README.md`.

## Convenciones de código

- Mantén la estructura, nombres y estilo existentes.
- Backend ESM (`import`), controladores por módulo, respuestas `{ data }`,
  listados paginados `{ items, total, page, limit, pages }` y errores `{ msg }`.
- Frontend React con Bootstrap 5; usa los componentes y estilos ya existentes.
- Roles: `GERENTE_GENERAL`, `ADMIN_INVENTARIO`, `EMPLEADO`, `CLIENTE`.
  El "administrador" del sistema es `GERENTE_GENERAL`.
- Si cambia un endpoint, actualiza en el mismo trabajo:
  `backend/README.md`, la colección Postman y `postman/README.md`.
