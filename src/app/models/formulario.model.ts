export interface Criterio {
  id: string;
  texto: string;
  /** Archivado: ya tiene calificaciones, se oculta para nuevas evaluaciones pero sigue contando en resultados. */
  archivado?: boolean;
}

export interface Seccion {
  id: string;
  periodoId: string;
  nombre: string;
  criterios: Criterio[];
  premiacionIds: string[];
  /** Archivada: ya tiene calificaciones, se oculta para nuevas evaluaciones pero sigue contando en resultados. */
  archivado?: boolean;
}
