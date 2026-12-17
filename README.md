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

## Requisitos previos

| Requisito | Detalle |
|---|---|
| Sistema | Windows 10/11, macOS o Linux |
| Docker | 24 o superior, con Docker Compose v2, en ejecución. En Windows, Docker Desktop con WSL 2 |
| Memoria para Docker | 8 GB recomendados: compilar `typia` consume bastante |
| Git | Solo si clonas los repositorios; con el .zip no hace falta |
| Puertos libres | 8080 (web) y 8081 (API de Go) |
| Internet | En la primera construcción |

No hace falta instalar Go ni Node. En Windows, los comandos `docker` funcionan en
PowerShell; los scripts `.sh` (calidad y arranque en frío) se ejecutan desde Git
Bash, que viene con Git. Comprobar Docker:

```bash
docker compose version
```

## Repositorios

La plataforma espera los tres repositorios de las aplicaciones dentro de este:

```
matrix-platform/
├── ms-matrix-qr/
├── ms-matrix-stats/
└── fe-matrix-dashboard/
```

## Carpetas de la plataforma

| Carpeta | Contenido |
|---|---|
| [integration-tests](integration-tests/README.md) | Pruebas de integración de los tres servicios |
| [performance-tests](performance-tests/README.md) | Carga, latencia y arranque en frío |
| `cloud-sim` | Simulación de un despliegue en la nube |
| `quality` | Code smells, duplicación y vulnerabilidades |

## Levantar

1. Crear la configuración:

```bash
cp .env.example .env
```

2. Construir y arrancar (las pruebas unitarias corren durante la construcción; la
   primera vez tarda varios minutos):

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

### Desde la terminal (macOS, Linux o Git Bash)

La API de Go también está en el puerto 8081. Obtener un token:

```bash
curl -s localhost:8081/api/v1/auth/login -H 'Content-Type: application/json' -d '{"username":"demo","password":"matrix-demo-2026"}'
```

Usarlo (reemplaza `TOKEN`):

```bash
curl -s localhost:8081/api/v1/matrix/qr -H 'Authorization: Bearer TOKEN' -H 'Content-Type: application/json' -d '{"matrix":[[1,2],[3,4],[5,6]]}'
```

### Desde PowerShell (Windows)

```powershell
$login = Invoke-RestMethod -Method Post -Uri http://localhost:8081/api/v1/auth/login -ContentType 'application/json' -Body '{"username":"demo","password":"matrix-demo-2026"}'
Invoke-RestMethod -Method Post -Uri http://localhost:8081/api/v1/matrix/qr -Headers @{ Authorization = "Bearer $($login.token)" } -ContentType 'application/json' -Body '{"matrix":[[1,2],[3,4],[5,6]]}' | ConvertTo-Json -Depth 6
```

## Probar

Unitarias y de integración: se ejecutan en `docker compose build`.
De integración entre los tres servicios, con la plataforma construida:

```bash
docker compose run --rm integration-tests
```

De rendimiento (carga y latencia):

```bash
docker compose run --rm performance-tests
```

## Calidad y seguridad

La construcción de cada imagen exige el 100% de cobertura. Para revisar code
smells, duplicación y vulnerabilidades:

```bash
sh quality/quality-and-security-check.sh
```

## Simulación de nube en local

Reproduce las condiciones de un despliegue: HTTPS entre servicios, puerto
asignado por la plataforma, recursos limitados y cookie `Secure`. No es un
emulador de Google Cloud. Requiere las imágenes ya construidas
(`docker compose build`).

```bash
docker compose -f cloud-sim/docker-compose.yml up -d --wait fe-matrix-dashboard
```

La web queda en <http://localhost:8090>. Probar y detener:

```bash
docker compose -f cloud-sim/docker-compose.yml run --rm integration-tests
```

```bash
docker compose -f cloud-sim/docker-compose.yml down -v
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
| 401 en `curl` después de un rato | El token de acceso dura 15 minutos; vuelve a pedirlo |
| Pide ingresar tras reiniciar | Las sesiones están en memoria |

## Desplegar en la nube (Google Cloud Run)

> Estos comandos todavía no se han ejecutado contra una cuenta real.

Ejecútalos en macOS, Linux o Cloud Shell. Requiere `gcloud` instalado, sesión iniciada y un proyecto con facturación.
En Cloud Run no existe la red de Docker: los servicios se hablan por HTTPS.

```bash
export JWT_SECRET=$(openssl rand -hex 32)
export AUTH_PASSWORD=$(openssl rand -hex 12)

gcloud run deploy ms-matrix-stats --source ms-matrix-stats --region us-central1 \
  --allow-unauthenticated --cpu-boost --set-env-vars JWT_SECRET=$JWT_SECRET
STATS_URL=$(gcloud run services describe ms-matrix-stats --region us-central1 --format 'value(status.url)')

gcloud run deploy ms-matrix-qr --source ms-matrix-qr --region us-central1 \
  --allow-unauthenticated --cpu-boost --max-instances 1 \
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

    Note over W,Q: El refresh token queda en una cookie HttpOnly
    W->>Q: POST /api/v1/auth/refresh (al recargar o si vence el token)
    Q-->>W: Token nuevo y cookie nueva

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
