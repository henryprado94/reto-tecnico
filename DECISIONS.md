# Decisiones técnicas

## Ambigüedades del enunciado

| Duda | Decisión | Motivo |
|---|---|---|
| Pide "rotación" y también "factorización QR" | Se hacen ambas | Cubre las dos lecturas |
| ¿Sobre qué matrices van las estadísticas? | Rotada, Q y R; global y por matriz | "Matrices devueltas", en plural |
| "Diagonal" en matrices rectangulares | Todo fuera de la diagonal principal es cero | Definición habitual de matriz diagonal rectangular |
| Decimales | Tolerancia 1e-10 para el cero | La QR deja ruido de redondeo |

## Diseño

- **Hexagonal:** el dominio no importa frameworks; Fiber, Express, HTTP y JWT son
  adaptadores. Los puertos existen donde hay algo que sustituir en pruebas.
- **QR con Householder:** más estable que Gram-Schmidt clásico y válida para
  cualquier forma. Coste O(m·n·min(m,n)).
- **QR reducida:** evita calcular una Q de m×m cuando hay muchas más filas que columnas.
- **HTTP síncrono:** el cliente necesita la respuesta completa. Tiene timeout de
  10 s y responde 502 si Node falla.
- **JWT HS256:** secreto compartido, simple para dos servicios propios. Con más
  consumidores convendría RS256 para que solo el emisor pueda firmar.
- **Token reenviado:** Node autoriza la petición original sin credenciales extra.
- **Sesión:** token de acceso de 15 minutos en memoria y refresh token opaco de un
  solo uso en cookie `HttpOnly` + `SameSite=Strict`. Reutilizar uno revoca la
  sesión, con 10 s de margen para dos pestañas a la vez.
- **Refresh tokens en memoria:** evita añadir una base de datos, pero obliga a
  una sola instancia de Go (`--max-instances 1`). En producción irían en Redis.
- **Nginx como puente:** un solo origen para el navegador, sin CORS.
- **4 repositorios:** cada servicio se versiona y despliega por separado; la
  plataforma solo orquesta.

## Rendimiento

Medido en una máquina local con Docker Desktop, antes y después de
optimizar. Son valores orientativos y varían entre ejecuciones.

| Medición | Antes | Después |
|---|---|---|
| QR 200×200 (solo cálculo) | 72 ms | 7,4 ms |
| `POST /matrix/qr` 100×100, 10 concurrentes | 201 req/s | 290–390 req/s |
| `POST /statistics` 200×200, 10 concurrentes | 223 req/s | 550–600 req/s |
| `POST /matrix/qr` 3×3, 50 concurrentes | 3300 req/s | 3500–4200 req/s |
| Arranque en frío `ms-matrix-qr` | 263 ms | 257 ms |
| Arranque en frío `ms-matrix-stats` | 408 ms | 350–370 ms |

El arranque se mide desde `docker run` hasta el primer `/health`, e incluye la
creación del contenedor. Para repetirlo: `docker compose run --rm performance-tests` y
`sh performance-tests/container-cold-start.perf.sh` (con `ms-matrix-qr` y `ms-matrix-stats` construidas).

Qué se hizo:

- **QR:** columnas en memoria contigua y bucles desenrollados.
- **Go:** `goccy/go-json` (en un benchmark propio, 3,6× más rápido leyendo que la
  librería estándar).
- **Conexiones:** keep-alive entre Nginx, Go y Node. En local se nota poco; en la
  nube evita un handshake TLS por petición.
- **Node:** validación y serialización generadas por `typia`, y un solo archivo
  empaquetado sin `node_modules`.
- **Descartado:** `NODE_COMPILE_CACHE` (ganancia dentro del ruido).

## Limitaciones conocidas

- Un único usuario de demostración, sin base de datos.
- El límite de intentos de login es por instancia y por IP; detrás de Nginx todos
  los navegadores comparten IP.
- Sin HTTPS en local; en Cloud Run lo pone la plataforma.
- Sin pipeline de CI/CD.
