import { Service, computed, inject } from '@angular/core';
import { Usuario } from '../models/usuario.model';
import { AuthService } from './auth.service';
import { EvaluacionesService } from './evaluaciones.service';
import { PeriodosService } from './periodos.service';

/** Jueces separados por periodo: cada juez participa en los periodos de su `periodoIds`. */
@Service()
export class JuecesService {
  private readonly auth = inject(AuthService);
  private readonly periodos = inject(PeriodosService);
  private readonly evaluaciones = inject(EvaluacionesService);

  /** Jueces del periodo seleccionado (el activo para jueces y público). */
  readonly delPeriodo = computed(() => {
    const periodoId = this.periodos.seleccionado()?.id;
    return periodoId ? this.auth.jueces().filter((j) => this.periodosDe(j).includes(periodoId)) : [];
  });

  /** Jueces registrados que no participan en el periodo seleccionado. */
  readonly deOtrosPeriodos = computed(() => {
    const ids = new Set(this.delPeriodo().map((j) => j.id));
    return this.auth.jueces().filter((j) => !ids.has(j.id));
  });

  /** ¿El juez con sesión iniciada participa en el periodo activo? */
  readonly usuarioActualEnPeriodo = computed(() => {
    const actual = this.auth.usuarioActual();
    if (!actual) return false;
    const juez = this.auth.jueces().find((j) => j.id === actual.id) ?? actual;
    const periodoId = this.periodos.seleccionado()?.id;
    return !!periodoId && this.periodosDe(juez).includes(periodoId);
  });

  porEmail(email: string): Usuario | undefined {
    const buscado = email.trim().toLowerCase();
    return this.auth.jueces().find((j) => j.email.toLowerCase() === buscado);
  }

  /** Crea el juez en el periodo seleccionado; si ya existe (de otro periodo), solo lo agrega al periodo. */
  async agregar(datos: { nombre: string; email: string; password: string }): Promise<{ ok: boolean; error?: string }> {
    const periodoId = this.periodos.seleccionado()?.id;
    if (!periodoId) return { ok: false, error: 'Primero crea o selecciona un periodo.' };
    const existente = this.porEmail(datos.email);
    if (existente) {
      if (this.periodosDe(existente).includes(periodoId)) {
        return { ok: false, error: 'Ese juez ya está en este periodo.' };
      }
      await this.agregarAlPeriodo(existente.id);
      return { ok: true };
    }
    return this.auth.agregarJuez(datos, periodoId);
  }

  async agregarAlPeriodo(juezId: string): Promise<void> {
    const periodoId = this.periodos.seleccionado()?.id;
    const juez = this.auth.jueces().find((j) => j.id === juezId);
    if (!periodoId || !juez) return;
    const actuales = this.periodosDe(juez);
    if (actuales.includes(periodoId)) return;
    await this.auth.asignarPeriodosJuez(juezId, [...actuales, periodoId]);
  }

  /** Quita al juez del periodo seleccionado. Su cuenta y sus evaluaciones se conservan. */
  async quitarDelPeriodo(juezId: string): Promise<void> {
    const periodoId = this.periodos.seleccionado()?.id;
    const juez = this.auth.jueces().find((j) => j.id === juezId);
    if (!periodoId || !juez) return;
    await this.auth.asignarPeriodosJuez(
      juezId,
      this.periodosDe(juez).filter((id) => id !== periodoId),
    );
  }

  private periodosDe(juez: Usuario): string[] {
    return juez.periodoIds ?? this.evaluaciones.periodosConEvaluaciones(juez.id);
  }
}
