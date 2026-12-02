# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

App Angular 22 para evaluar cortometrajes por periodos: admins gestionan periodos, cortometrajes, formulario de evaluación, premiaciones y jueces; jueces califican; público vota vía QR. Backend 100% Firebase (Auth + Firestore) desde el SDK cliente, sin servidor propio.

**Todo en español**: UI, textos, nombres de variables/métodos, comentarios y docs. Convenciones Angular/TS generales están en `.claude/CLAUDE.md` (no duplicar aquí).

## Comandos

```bash
npm start                                   # ng serve, http://localhost:4200
npm run build                               # build producción → dist/cortometrajes-ldd/browser
npm test                                    # Vitest vía @angular/build:unit-test (jsdom)
npx ng test --include src/app/app.spec.ts   # un solo archivo de test
npx prettier --write <archivos>             # formato (printWidth 100, singleQuote)
firebase deploy --only firestore:rules      # publicar firestore.rules (proyecto en .firebaserc)
```

No hay linter configurado. Deploy: push a `main` → GitHub Actions (`.github/workflows`) construye con `--base-href /<repo>/` y publica en GitHub Pages. Por eso el router usa `withHashLocation()`; no quitarlo.

## Arquitectura

- **`src/app/firebase.ts`**: instancias únicas `auth` y `db`; servicios importan de aquí. Config en `src/environments/` (prod reemplaza vía `fileReplacements`).
- **Servicios = store en tiempo real**: cada servicio (`services/*.service.ts`) abre un `onSnapshot` sobre su colección completa en el constructor, guarda en signal privado y expone signals readonly + `cargando`. Escrituras con `addDoc/updateDoc/deleteDoc` directo; la UI se actualiza sola por el snapshot. Seguir este patrón para nuevas colecciones.
- **Periodo como filtro global**: `PeriodosService.seleccionado()` es el eje. Los demás servicios filtran por `periodoId` con `computed()`. Solo admin elige periodo (persistido en localStorage `ldd.periodo-seleccionado`); jueces/público siempre ven `activo()` (el que cubre la fecha actual o el más reciente). Al crear entidades se usa el `periodoId` del seleccionado.
- **Auth y roles**: Firebase Auth para login; rol (`admin` | `juez`) y `periodoIds` viven en Firestore `usuarios/{uid}`. `AuthService.agregarJuez` crea usuarios con una app Firebase secundaria para no cerrar la sesión del admin. Guards en `guards/auth.guard.ts` (`soloAdmin`, `soloJuez`, `soloInvitado`, `resultadosGuard`) esperan `auth.listo()` antes de decidir. Ruta `/votar` es pública (sin login).
- **Reglas Firestore** (`firestore.rules`) replican los roles: admin escribe casi todo; juez solo crea evaluaciones con su `juezId`; `votosPublico` acepta creación anónima solo si `configuracionVotacion/{periodoId}.abierta == true` y con campos exactos. Si cambias la forma de un documento, actualizar reglas también.

## Reglas de dominio no obvias

- **Evaluaciones duplicadas**: puede haber más de una por juez/cortometraje. Cálculos deben partir de `EvaluacionesService.evaluacionesUnicas()` (conserva la más antigua), no de `evaluaciones()`.
- **Premiaciones/resultados finales** usan `evaluacionesParaPremiacion()`: solo jueces que calificaron el 100% de cortometrajes del periodo.
- **Archivado vs eliminado** en formulario: secciones/criterios con calificaciones se archivan (`archivado: true`), no se borran. Jueces ven `FormularioService.seccionesActivas()` (sin archivados); resultados usan `secciones()` que incluye archivados.
- **Votos del público**: id de documento `${periodoId}_${votanteId}` (un voto por dispositivo, `votanteId` UUID en localStorage). Admin abre/cierra votación en `configuracionVotacion`.
- **Jueces sin `periodoIds`** (legacy): se consideran miembros de periodos donde ya tienen evaluaciones (`periodosConEvaluaciones`).
- Fechas se guardan como `number` (epoch ms), no `Timestamp`.

## UI

- Tailwind v4 (`src/styles.css`, vía PostCSS) + variables CSS propias (`--bg`, `--primary`, etc.) con tema claro/oscuro por `data-theme` en `<html>` (`TemaService`). Variante `dark:` ligada a `[data-theme="dark"]`, no a `prefers-color-scheme`.
- Componentes compartidos en `src/app/shared/`: usar `ConfirmService.pedir()` (diálogo propio) en vez de `confirm()` nativo; `Skeleton` para estados de carga; `field-error` para validación.
- PDF con `jspdf` + `jspdf-autotable` (resultados) y QR con `qrcode` (votación del público).
