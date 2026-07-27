# Guía de instalación y arranque — OpenWA

Esta guía resume, en español, los pasos para levantar **OpenWA** (API Gateway de WhatsApp) en este repositorio, tanto en modo local/desarrollo como con Docker/Podman.

> Basado en [README.md](./README.md) y [docs/README.md](./docs/README.md). Consulta esos archivos para más detalle (arquitectura, API, seguridad, etc.).

---

## 0. Qué es este proyecto

OpenWA es un backend en **NestJS 11 + TypeScript** que expone una API REST/WebSocket para WhatsApp (usando `whatsapp-web.js` como motor), con:

- Backend (`src/`): API, sesiones, webhooks, colas, etc.
- Dashboard (`dashboard/`): frontend React + Vite.
- Base de datos: SQLite (por defecto, sin configuración) o PostgreSQL.
- Cache/colas opcionales con Redis.
- Almacenamiento local o S3/MinIO.

Hay **dos formas** de levantarlo: local con Node, o con contenedores (Docker/Podman).

---

## 1. Requisitos previos

| Herramienta | Versión | Notas |
|---|---|---|
| **Node.js** | 22 LTS | Es la versión usada realmente por el `Dockerfile` (`node:22-slim`). Instálala con [nvm](https://github.com/nvm-sh/nvm) o descárgala de nodejs.org. |
| **npm** | incluido con Node 22 | El `postinstall` instala automáticamente las dependencias del dashboard. |
| **Git** | cualquiera reciente | Para clonar el repo. |
| **Docker** o **Podman** | solo si usarás contenedores | Ver sección 4. |

No necesitas instalar PostgreSQL, Redis ni MinIO para empezar: la configuración mínima usa **SQLite** y almacenamiento **local**, sin dependencias externas.

---

## 2. Opción A — Desarrollo local (sin Docker)

Es la opción más simple para programar y probar cambios con recarga en caliente.

```bash
# 1. Clonar el repositorio (omite este paso si ya lo tienes)
git clone https://github.com/rmyndharis/OpenWA.git
cd OpenWA

# 2. Instalar dependencias (instala también las del dashboard vía postinstall)
npm install

# 3. Configurar variables de entorno mínimas
cp .env.minimal .env

# 4. Crear carpetas de datos locales (sesiones y media)
mkdir -p data/sessions data/media

# 5. Levantar API + Dashboard juntos (con recarga en caliente)
npm run dev
```

`npm run dev` ejecuta en paralelo:
- `npm run start:dev` → API NestJS con `--watch` (puerto **2785**)
- `npm run dashboard:dev` → Dashboard Vite (puerto **2886**)

Acceso una vez arrancado:
- Dashboard: http://localhost:2886
- API: http://localhost:2785/api
- Swagger (docs interactivas): http://localhost:2785/api/docs
- Health check: http://localhost:2785/api/health

### Otros scripts útiles (`package.json`)

| Comando | Qué hace |
|---|---|
| `npm run start` | Levanta solo la API (sin watch). |
| `npm run start:dev` | Levanta solo la API con recarga en caliente. |
| `npm run start:debug` | Igual que `start:dev` pero con el inspector de Node activado. |
| `npm run build` | Compila la API a `dist/` (`nest build`). |
| `npm run start:prod` | Ejecuta el build compilado (`node dist/main`) — modo producción. |
| `npm run dashboard:dev` | Levanta solo el dashboard. |
| `npm run dashboard:build` | Compila el dashboard para producción. |
| `npm run lint` / `npm run lint:fix` | Linter (ESLint). |
| `npm run test` / `test:watch` / `test:cov` | Tests unitarios (Jest). |
| `npm run test:e2e` | Tests end-to-end. |
| `npm run migration:run` | Ejecuta migraciones de TypeORM (solo relevante si usas PostgreSQL). |

### Sobre la API Key

Al primer arranque, OpenWA genera automáticamente una API key de administrador aleatoria y la guarda en `data/.api-key` (también se imprime en los logs de arranque). Úsala en el header `X-API-Key` para llamar a la API.

Si quieres una key fija y predecible **solo para desarrollo local**, agrega en tu `.env`:
```
ALLOW_DEV_API_KEY=true
```
Esto habilita la key conocida `dev-admin-key` (nunca usar en producción).

---

## 3. Opción B — Docker (recomendado para probar todo el stack rápido)

### 3.1 Stack de desarrollo/smoke test (`docker-compose.dev.yml`)

Construye la imagen de producción y levanta API + Dashboard con SQLite, sin necesidad de tener Node instalado localmente.

```bash
git clone https://github.com/rmyndharis/OpenWA.git
cd OpenWA

docker compose -f docker-compose.dev.yml up -d
```

Acceso:
- Dashboard: http://localhost:2886
- API: http://localhost:2785/api
- Swagger: http://localhost:2785/api/docs

> Nota: este compose **no** tiene hot-reload (no monta el código fuente); es para probar el stack empaquetado, no para desarrollar activamente.

### 3.2 Stack de producción (`docker-compose.yml`)

Incluye Traefik, proxy del socket de Docker (para orquestación de sesiones), y perfiles opcionales:

```bash
# Básico (SQLite, almacenamiento local)
docker compose up -d

# Con PostgreSQL
docker compose --profile postgres up -d

# Stack completo (Postgres + Redis + Dashboard + Traefik)
docker compose --profile full up -d
```

| Perfil | Qué habilita |
|---|---|
| `postgres` | Contenedor de PostgreSQL |
| `redis` | Contenedor de Redis (cache/colas) |
| `minio` | Almacenamiento S3-compatible |
| `with-dashboard` | Contenedor del dashboard |
| `with-proxy` | Traefik como reverse proxy |
| `full` | Todos los anteriores |

Antes de usar los perfiles `postgres` o `minio` en producción, define contraseñas/credenciales fuertes en tu `.env` (`DATABASE_PASSWORD`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`) — la app rechaza arrancar con valores vacíos o de ejemplo cuando estos perfiles están activos.

### 3.3 Copiar variables de entorno antes de usar Docker de producción

```bash
cp .env.example .env
# Edita .env según tus necesidades (dominio, base de datos, storage, etc.)
```

---

## 4. ¿Podman en vez de Docker?

Sí, es posible — OpenWA solo necesita un socket compatible con la API de Docker. En modo rootless de Podman:

```bash
systemctl --user start podman.socket
systemctl --user enable podman.socket
export DOCKER_HOST=unix:///run/user/$(id -u)/podman/podman.sock
```

Agrega la línea `export DOCKER_HOST=...` a tu `~/.bashrc` (o `~/.zshrc`) para que quede permanente. Después de eso, los comandos `docker compose ...` de las secciones anteriores funcionan igual usando el binario `podman-compose` o el propio `docker compose` si tienes `podman-docker` instalado (el alias `docker` → `podman`).

> Ten en cuenta: este flujo está documentado para entornos **Linux/WSL**. En Windows nativo, Podman Desktop expone Docker API de forma distinta; revisa la documentación oficial de Podman Desktop para Windows si ese es tu caso.

---

## 5. Resumen rápido (cheatsheet)

```bash
# --- Desarrollo local ---
git clone https://github.com/rmyndharis/OpenWA.git && cd OpenWA
npm install
cp .env.minimal .env
mkdir -p data/sessions data/media
npm run dev
# -> Dashboard: http://localhost:2886 | API: http://localhost:2785/api

# --- Docker (todo en uno, rápido) ---
git clone https://github.com/rmyndharis/OpenWA.git && cd OpenWA
docker compose -f docker-compose.dev.yml up -d

# --- Docker producción con perfiles ---
cp .env.example .env
docker compose --profile full up -d
```

---

## 6. Siguientes pasos / documentación relacionada

- [docs/08-development-guidelines.md](./docs/08-development-guidelines.md) — estándares de código.
- [docs/10-devops-infrastructure.md](./docs/10-devops-infrastructure.md) — despliegue y configuración de entorno.
- [docs/12-troubleshooting-faq.md](./docs/12-troubleshooting-faq.md) — problemas comunes (útil si una sesión se queda en "authenticating").
- [docs/06-api-specification.md](./docs/06-api-specification.md) — referencia completa de la API.
