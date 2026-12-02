export type Rol = 'admin' | 'juez';

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  creadoEn: number;
  /**
   * Periodos en los que participa el juez. Si no existe (jueces anteriores a este campo),
   * se toma como miembro de los periodos donde ya tiene evaluaciones.
   */
  periodoIds?: string[];
}
