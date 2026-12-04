import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Evaluacion } from '../models/evaluacion.model';
import { Criterio, Seccion } from '../models/formulario.model';
import { AuthService } from './auth.service';
import { EvaluacionesService } from './evaluaciones.service';
import { PeriodosService } from './periodos.service';

const COLECCION = 'formulario';

export type ResultadoBaja = 'archivado' | 'eliminado';

@Injectable({ providedIn: 'root' })
export class FormularioService {
  private readonly periodos = inject(PeriodosService);
  private readonly evaluaciones = inject(EvaluacionesService);
  private readonly auth = inject(AuthService);

  private readonly _secciones = signal<Seccion[]>([]);
  readonly secciones = computed(() => {
    const periodoId = this.periodos.seleccionado()?.id;
    return this._secciones().filter((s) => s.periodoId === periodoId);
  });

  /**
   * Secciones y criterios vigentes (sin archivados): lo que ven los jueces al evaluar.
   * Para resultados usar `secciones()`, que incluye archivados para no alterar evaluaciones previas.
   */
  readonly seccionesActivas = computed(() =>
    this.secciones()
      .filter((s) => !s.archivado)
      .map((s) => ({ ...s, criterios: s.criterios.filter((c) => !c.archivado) })),
  );

  /** Secciones duplicadas cuyo borrado ya se pidió, para no repetirlo mientras llega el snapshot. */
  private readonly borrandoDuplicados = new Set<string>();

  private readonly _cargando = signal(true);
  readonly cargando = this._cargando.asReadonly();

  constructor() {
    // La colección exige sesión: Firestore cancela el listener al salir, así que se abre de nuevo en cada sesión.
    effect((alLimpiar) => {
      if (!this.auth.listo()) return;
      if (!this.auth.sesionId()) {
        this._secciones.set([]);
        this._cargando.set(false);
        return;
      }
      this._cargando.set(true);
      const desuscribir = onSnapshot(
        collection(db, COLECCION),
        (snap) => {
          this._secciones.set(
            snap.docs.map((d) => {
              const datos = d.data();
              // Criterios guardados sin id (versión previa): id determinista por posición, se persiste en la
              // siguiente escritura del admin. Sin esto todos compartían la llave `undefined` al calificar.
              const criterios = ((datos['criterios'] ?? []) as Partial<Criterio>[]).map((c, i) => ({
                ...c,
                id: c.id ?? `${d.id}_${i}`,
              }));
              return {
                id: d.id,
                ...datos,
                criterios,
                premiacionIds: datos['premiacionIds'] ?? [],
              } as Seccion;
            }),
          );
          this._cargando.set(false);
        },
        (error) => {
          console.error('Error al escuchar el formulario en tiempo real', error);
          this._cargando.set(false);
        },
      );
      alLimpiar(desuscribir);
    });

    effect(() => {
      if (!this.auth.esAdmin() || this._cargando() || this.evaluaciones.cargando()) return;
      this.limpiarSeccionesDuplicadas(this._secciones(), this.evaluaciones.todas());
    });
  }

  agregarSeccion(nombre: string): void {
    const periodoId = this.periodos.seleccionado()?.id;
    const nombreLimpio = nombre.trim();
    if (!nombreLimpio || !periodoId) return;
    addDoc(collection(db, COLECCION), {
      nombre: nombreLimpio,
      criterios: [],
      premiacionIds: [],
      periodoId,
    });
  }

  /** ¿Alguna evaluación del periodo ya calificó este criterio? Mientras cargan evaluaciones se asume que sí. */
  criterioTieneDatos(criterioId: string): boolean {
    return this.evaluaciones.cargando() || this.criteriosConDatos().has(criterioId);
  }

  /** Ids de criterios que ya tienen al menos una calificación en el periodo seleccionado. */
  private readonly criteriosConDatos = computed(() => {
    const ids = new Set<string>();
    for (const e of this.evaluaciones.evaluaciones()) {
      for (const criterioId of Object.keys(e.puntuaciones)) ids.add(criterioId);
    }
    return ids;
  });

  seccionTieneDatos(seccionId: string): boolean {
    const seccion = this._secciones().find((s) => s.id === seccionId);
    return !!seccion && seccion.criterios.some((c) => this.criterioTieneDatos(c.id));
  }

  /** Archiva la sección si ya tiene calificaciones; si no, la elimina. */
  async eliminarSeccion(seccionId: string): Promise<ResultadoBaja> {
    if (this.seccionTieneDatos(seccionId)) {
      await updateDoc(doc(db, COLECCION, seccionId), { archivado: true });
      return 'archivado';
    }
    await deleteDoc(doc(db, COLECCION, seccionId));
    return 'eliminado';
  }

  async restaurarSeccion(seccionId: string): Promise<void> {
    await updateDoc(doc(db, COLECCION, seccionId), { archivado: false });
  }

  agregarCriterio(seccionId: string, texto: string): void {
    const textoLimpio = texto.trim();
    if (!textoLimpio) return;
    const seccion = this._secciones().find((s) => s.id === seccionId);
    if (!seccion) return;
    updateDoc(doc(db, COLECCION, seccionId), {
      criterios: [...seccion.criterios, { id: crypto.randomUUID(), texto: textoLimpio }],
    });
  }

  /** Archiva el criterio si ya tiene calificaciones; si no, lo elimina. */
  async eliminarCriterio(seccionId: string, criterioId: string): Promise<ResultadoBaja | null> {
    const seccion = this._secciones().find((s) => s.id === seccionId);
    if (!seccion) return null;
    if (this.criterioTieneDatos(criterioId)) {
      await this.marcarCriterio(seccion, criterioId, true);
      return 'archivado';
    }
    await updateDoc(doc(db, COLECCION, seccionId), {
      criterios: seccion.criterios.filter((c) => c.id !== criterioId),
    });
    return 'eliminado';
  }

  async restaurarCriterio(seccionId: string, criterioId: string): Promise<void> {
    const seccion = this._secciones().find((s) => s.id === seccionId);
    if (!seccion) return;
    await this.marcarCriterio(seccion, criterioId, false);
  }

  private marcarCriterio(seccion: Seccion, criterioId: string, archivado: boolean): Promise<void> {
    return updateDoc(doc(db, COLECCION, seccion.id), {
      criterios: seccion.criterios.map((c) => (c.id === criterioId ? { ...c, archivado } : c)),
    });
  }

  alternarPremiacion(seccionId: string, premiacionId: string, seleccionada: boolean): void {
    const seccion = this._secciones().find((s) => s.id === seccionId);
    if (!seccion) return;
    const premiacionIds = seleccionada
      ? [...seccion.premiacionIds, premiacionId]
      : seccion.premiacionIds.filter((id) => id !== premiacionId);
    updateDoc(doc(db, COLECCION, seccionId), { premiacionIds });
  }

  quitarPremiacionDeSecciones(premiacionId: string): void {
    for (const seccion of this._secciones()) {
      if (!seccion.premiacionIds.includes(premiacionId)) continue;
      updateDoc(doc(db, COLECCION, seccion.id), {
        premiacionIds: seccion.premiacionIds.filter((id) => id !== premiacionId),
      });
    }
  }

  /**
   * Borra secciones repetidas dentro de un periodo (mismo nombre y mismos criterios), creadas por siembras
   * simultáneas. Solo borra copias sin calificaciones; conserva la que tiene datos y une sus premiaciones.
   */
  private async limpiarSeccionesDuplicadas(
    secciones: Seccion[],
    evaluaciones: Evaluacion[],
  ): Promise<void> {
    const calificadosPorPeriodo = new Map<string, Set<string>>();
    for (const e of evaluaciones) {
      const ids = calificadosPorPeriodo.get(e.periodoId) ?? new Set<string>();
      for (const criterioId of Object.keys(e.puntuaciones)) ids.add(criterioId);
      calificadosPorPeriodo.set(e.periodoId, ids);
    }
    const tieneDatos = (s: Seccion) =>
      s.criterios.some((c) => calificadosPorPeriodo.get(s.periodoId)?.has(c.id) ?? false);
    const normalizar = (texto: string) => texto.trim().toLowerCase();

    const grupos = new Map<string, Seccion[]>();
    for (const s of secciones) {
      if (this.borrandoDuplicados.has(s.id)) continue;
      const clave = [
        s.periodoId,
        normalizar(s.nombre),
        !!s.archivado,
        ...s.criterios.map((c) => normalizar(c.texto)).sort(),
      ].join('|');
      grupos.set(clave, [...(grupos.get(clave) ?? []), s]);
    }

    for (const grupo of grupos.values()) {
      if (grupo.length < 2) continue;
      const [conservar, ...resto] = [...grupo].sort(
        (a, b) =>
          Number(tieneDatos(b)) - Number(tieneDatos(a)) ||
          b.premiacionIds.length - a.premiacionIds.length ||
          a.id.localeCompare(b.id),
      );
      const borrar = resto.filter((s) => !tieneDatos(s));
      if (borrar.length < resto.length) {
        console.warn(
          `Sección "${conservar.nombre}" repetida con calificaciones en varias copias; no se borra.`,
        );
      }
      if (borrar.length === 0) continue;

      for (const s of borrar) this.borrandoDuplicados.add(s.id);
      const premiacionIds = [...new Set([conservar, ...borrar].flatMap((s) => s.premiacionIds))];
      if (premiacionIds.length !== conservar.premiacionIds.length) {
        await updateDoc(doc(db, COLECCION, conservar.id), { premiacionIds });
      }
      await Promise.all(borrar.map((s) => deleteDoc(doc(db, COLECCION, s.id))));
    }
  }
}
