# matrix-platform

Manual para levantar y usar la plataforma de matrices.

## Qué hace

```
Navegador ──> fe-matrix-dashboard (Nginx + React)
                 ├── /api/v1/matrix/qr ──> ms-matrix-qr (Go + Fiber)
                 │                            └── HTTP ──> ms-matrix-stats
                 └── /api/v1/statistics ───────────────> ms-matrix-stats (Express + TS)
```

1. `ms-matrix-qr` rota la matriz 90° y calcula su factorización QR.
2. Envía la rotada, Q y R a `ms-matrix-stats`.
3. `ms-matrix-stats` devuelve máximo, mínimo, promedio, suma y si alguna es diagonal.

## Requisitos

Docker con Docker Compose. No hace falta instalar Go ni Node.

## Repositorios

La plataforma espera los tres repositorios de las aplicaciones dentro de este:

```
matrix-platform/
├── ms-matrix-qr/
├── ms-matrix-stats/
└── fe-matrix-dashboard/
```

## Levantar

1. Crear la configuración:

```bash
cp .env.example .env
```

2. Construir y arrancar (las pruebas unitarias corren durante la construcción):

```bash
docker compose up --build -d
```

3. Abrir <http://localhost:8080> e ingresar con `AUTH_USERNAME` y
   `AUTH_PASSWORD` de tu archivo `.env`.

## Credenciales de prueba

| Usuario | Contraseña |
|---|---|
| `demo` | `matrix-demo-2026` |

Son las de `.env.example`, solo para uso local. Cámbialas antes de desplegar.

## Usar

- Escribe una matriz, una fila por línea.
- **Rotar y factorizar QR** pasa por Go y Node.
- **Solo estadísticas** llama directo a Node.

### Desde la terminal

La API de Go también está en el puerto 8081. Obtener un token:

```bash
curl -s localhost:8081/api/v1/auth/login -H 'Content-Type: application/json' -d '{"username":"demo","password":"matrix-demo-2026"}'
```

Usarlo (reemplaza `TOKEN`):

```bash
curl -s localhost:8081/api/v1/matrix/qr -H 'Authorization: Bearer TOKEN' -H 'Content-Type: application/json' -d '{"matrix":[[1,2],[3,4],[5,6]]}'
```

## Probar

Unitarias y de integración: se ejecutan en `docker compose build`.
De extremo a extremo, con la plataforma construida:

```bash
docker compose run --rm e2e
```

Carga y latencia:

```bash
docker compose run --rm bench
```

## Ver registros y detener

```bash
docker compose logs -f
```

```bash
docker compose down
```

## Problemas comunes

| Síntoma | Solución |
|---|---|
| `copy .env.example to .env` | Falta el paso 1 |
| Puerto ocupado | Cambia `WEB_PORT` o `QR_PORT` en `.env` |
| 401 después de un rato | El token dura 1 hora; vuelve a ingresar |

## Desplegar en la nube (Google Cloud Run)

> Estos comandos todavía no se han ejecutado contra una cuenta real.

Requiere `gcloud` instalado, sesión iniciada y un proyecto con facturación.
En Cloud Run no existe la red de Docker: los servicios se hablan por HTTPS.

```bash
export JWT_SECRET=$(openssl rand -hex 32)
export AUTH_PASSWORD=$(openssl rand -hex 12)

gcloud run deploy ms-matrix-stats --source ms-matrix-stats --region us-central1 \
  --allow-unauthenticated --cpu-boost --set-env-vars JWT_SECRET=$JWT_SECRET
STATS_URL=$(gcloud run services describe ms-matrix-stats --region us-central1 --format 'value(status.url)')

gcloud run deploy ms-matrix-qr --source ms-matrix-qr --region us-central1 \
  --allow-unauthenticated --cpu-boost \
  --set-env-vars JWT_SECRET=$JWT_SECRET,AUTH_USERNAME=demo,AUTH_PASSWORD=$AUTH_PASSWORD,STATS_URL=$STATS_URL
QR_URL=$(gcloud run services describe ms-matrix-qr --region us-central1 --format 'value(status.url)')

gcloud run deploy fe-matrix-dashboard --source fe-matrix-dashboard --region us-central1 \
  --allow-unauthenticated --cpu-boost \
  --set-env-vars API_SCHEME=https,QR_API_HOST=${QR_URL#https://},QR_API_PORT=443,STATS_API_HOST=${STATS_URL#https://},STATS_API_PORT=443

echo "Contraseña: $AUTH_PASSWORD"
```

`--cpu-boost` acelera el arranque en frío. Para eliminarlo se puede añadir
`--min-instances 1`, que mantiene una instancia encendida y **tiene costo**.

Las APIs quedan accesibles desde internet y protegidas por JWT. En un entorno
real, los secretos irían en Secret Manager.

## Más información

- [Decisiones técnicas](DECISIONS.md)
- README de cada repositorio

## Diagrama de flujo

```mermaid
sequenceDiagram
    actor U as Usuario
    participant W as fe-matrix-dashboard
    participant Q as ms-matrix-qr (Go)
    participant S as ms-matrix-stats (Node)

    U->>W: Usuario y contraseña
    W->>Q: POST /api/v1/auth/login
    Q-->>W: Token JWT

    U->>W: Rotar y factorizar QR
    W->>Q: POST /api/v1/matrix/qr (Bearer)
    Q->>Q: Valida, factoriza QR y rota
    Q->>S: POST /api/v1/statistics (mismo token)
    S->>S: Valida y calcula
    S-->>Q: Estadísticas
    Q-->>W: Original, rotada, Q, R y estadísticas
    W-->>U: Muestra los resultados

    U->>W: Solo estadísticas
    W->>S: POST /api/v1/statistics (Bearer)
    S-->>W: Estadísticas
```
