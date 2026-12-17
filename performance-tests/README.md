# performance-tests

Miden el rendimiento de la plataforma. Los resultados dependen de la máquina y
varían entre ejecuciones. La comparación antes y después está en
[DECISIONS.md](../DECISIONS.md).

## Requisitos previos

- Windows, macOS o Linux. En Windows, Docker Desktop con WSL 2.
- Docker 24 o superior con Docker Compose v2, en ejecución.
- El archivo `.env` en la raíz (`cp .env.example .env`).
- La plataforma construida (`docker compose build`).
- Para el arranque en frío: `curl`, `perl` y el puerto 18999 libre.

## Archivos

| Archivo | Qué mide |
|---|---|
| `api-load.perf.ts` | Peticiones por segundo y latencia p50 y p99: QR de 3×3 y 100×100, y estadísticas de 200×200 |
| `container-cold-start.perf.sh` | Mediana de 7 arranques hasta responder `/health`, y tamaño de las imágenes |

## Ejecutar

Carga y latencia, desde la raíz:

```bash
docker compose run --rm performance-tests
```

Arranque en frío (requiere las imágenes construidas; en Windows, desde Git Bash,
que ya incluye `curl` y `perl`):

```bash
sh performance-tests/container-cold-start.perf.sh
```

## Diagrama de flujo

```mermaid
flowchart TD
    A["Construir las imágenes"] --> B{"Tipo de medición"}
    B -- "Carga y latencia" --> C["Login"]
    C --> D["Peticiones concurrentes"]
    D --> E["req/s, p50 y p99"]
    B -- "Arranque en frío" --> F["docker run"]
    F --> G["Esperar /health"]
    G --> H["Mediana de 7 ejecuciones"]
```
