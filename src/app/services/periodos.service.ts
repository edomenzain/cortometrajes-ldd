import { Injectable, computed, signal } from '@angular/core';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { Periodo } from '../models/periodo.model';

const COLECCION = 'periodos';
/** Documento global con el periodo que el admin eligió; lo leen todos (jueces y público incluidos). */
const REF_SELECCION = doc(db, 'configuracion', 'periodo');

@Injectable({ providedIn: 'root' })
export class PeriodosService {
  private readonly _periodos = signal<Periodo[]>([]);
  readonly periodos = this._periodos.asReadonly();

  private readonly _cargando = signal(true);
  readonly cargando = this._cargando.asReadonly();

  private readonly _seleccionadoId = signal<string | null>(null);

  readonly ordenados = computed(() =>
    [...this._periodos()].sort((a, b) => b.fechaInicio - a.fechaInicio),
  );

  /** Periodo cuya ventana de fechas cubre hoy; si ninguno, el más reciente. */
  readonly activo = computed<Periodo | undefined>(() => {
    const ahora = Date.now();
    return (
      this._periodos().find((p) => p.fechaInicio <= ahora && ahora <= p.fechaFin) ??
      this.ordenados()[0]
    );
  });

  /** Periodo elegido por el admin (persistido en Firestore); si no hay o ya no existe, el activo. */
  readonly seleccionado = computed<Periodo | undefined>(() => {
    const id = this._seleccionadoId();
    const elegido = id ? this._periodos().find((p) => p.id === id) : undefined;
    return elegido ?? this.activo();
  });

  constructor() {
    onSnapshot(
      collection(db, COLECCION),
      (snap) => {
        this._periodos.set(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Periodo));
        this._cargando.set(false);
      },
      (error) => {
        console.error('Error al escuchar periodos en tiempo real', error);
        this._cargando.set(false);
      },
    );

    onSnapshot(
      REF_SELECCION,
      (snap) => {
        const id = snap.data()?.['periodoId'];
        this._seleccionadoId.set(typeof id === 'string' ? id : null);
      },
      (error) => console.error('Error al escuchar el periodo seleccionado', error),
    );
  }

  /** Solo admin: fija el periodo que verán todos los usuarios. */
  seleccionar(id: string | null): void {
    this._seleccionadoId.set(id);
    setDoc(REF_SELECCION, { periodoId: id, actualizadoEn: Date.now() });
  }

  agregar(datos: { nombre: string; fechaInicio: number; fechaFin: number }): void {
    const nombre = datos.nombre.trim();
    if (!nombre) return;
    addDoc(collection(db, COLECCION), {
      nombre,
      fechaInicio: datos.fechaInicio,
      fechaFin: datos.fechaFin,
      creadoEn: Date.now(),
    });
  }

  editar(id: string, datos: { nombre: string; fechaInicio: number; fechaFin: number }): void {
    const nombre = datos.nombre.trim();
    if (!nombre) return;
    updateDoc(doc(db, COLECCION, id), {
      nombre,
      fechaInicio: datos.fechaInicio,
      fechaFin: datos.fechaFin,
    });
  }

  eliminar(id: string): void {
    deleteDoc(doc(db, COLECCION, id));
    if (this._seleccionadoId() === id) this.seleccionar(null);
  }

  porId(id: string): Periodo | undefined {
    return this._periodos().find((p) => p.id === id);
  }
}
