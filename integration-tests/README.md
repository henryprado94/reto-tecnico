# integration-tests

Pruebas de integración de la plataforma completa: comprueban que el frontend
(Nginx), `ms-matrix-qr` y `ms-matrix-stats` funcionan juntos, sin dobles de
prueba. Las pruebas de integración de cada API por separado están en su propio
repositorio.

## Requisitos previos

- Windows, macOS o Linux. En Windows, Docker Desktop con WSL 2.
- Docker 24 o superior con Docker Compose v2, en ejecución.
- El archivo `.env` en la raíz (`cp .env.example .env`).
- La plataforma construida (`docker compose build`). El comando levanta los
  servicios que falten.

## Archivos

| Archivo | Qué comprueba |
|---|---|
| `platform-api-flow.integration.test.ts` | Web servida, 401 sin token, flujo Go → Node, token compartido, matriz de 200×200, renovación y cierre de sesión |

## Ejecutar

Desde la raíz, con las imágenes construidas:

```bash
docker compose run --rm integration-tests
```

Usa el ejecutor de pruebas de Node 24, sin dependencias.

## Diagrama de flujo

```mermaid
flowchart LR
    T["integration-tests"] --> W["fe-matrix-dashboard"]
    W --> Q["ms-matrix-qr"]
    Q --> S["ms-matrix-stats"]
    W --> S
    T --> R{"¿Respuestas esperadas?"}
    R -- Sí --> OK["Pasa"]
    R -- No --> KO["Falla"]
```
