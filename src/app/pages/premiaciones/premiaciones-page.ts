import { afterNextRender, Component, computed, inject, Injector, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { PremiacionesService } from '../../services/premiaciones.service';
import { FormularioService } from '../../services/formulario.service';
import { Skeleton } from '../../shared/skeleton';
import { ConfirmService } from '../../shared/confirm.service';
import { Icono } from '../../shared/icono';
import { AltaRapida } from '../../shared/alta-rapida';
import { EdicionEnLinea } from '../../shared/edicion-en-linea';

@Component({
  selector: 'app-premiaciones-page',
  imports: [Skeleton, Icono, AltaRapida, EdicionEnLinea],
  templateUrl: './premiaciones-page.html',
})
export class PremiacionesPage {
  private readonly premiacionesService = inject(PremiacionesService);
  private readonly formulario = inject(FormularioService);
  private readonly confirmar = inject(ConfirmService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  protected readonly premiaciones = this.premiacionesService.premiaciones;
  protected readonly cargando = this.premiacionesService.cargando;
  protected readonly filasEsqueleto = [0, 1, 2];

  /** Secciones activas del formulario que evalúan cada premiación. */
  protected readonly seccionesPorPremiacion = computed(() => {
    const conteo = new Map<string, number>();
    for (const seccion of this.formulario.secciones()) {
      if (seccion.archivado) continue;
      for (const id of seccion.premiacionIds) conteo.set(id, (conteo.get(id) ?? 0) + 1);
    }
    return conteo;
  });

  protected readonly editandoId = signal<string | null>(null);

  protected agregar(nombre: string): void {
    this.premiacionesService.agregar(nombre);
  }

  protected editar(id: string): void {
    this.editandoId.set(id);
  }

  protected guardarEdicion(id: string, nombre: string): void {
    this.premiacionesService.editar(id, nombre);
    this.cerrarEdicion(id);
  }

  /** Sale del modo edición y devuelve el foco al botón de editar de la tarjeta. */
  protected cerrarEdicion(id: string): void {
    this.editandoId.set(null);
    afterNextRender(() => this.document.getElementById(`editar-premiacion-${id}`)?.focus(), {
      injector: this.injector,
    });
  }

  protected async eliminar(id: string, nombre: string): Promise<void> {
    const confirmado = await this.confirmar.pedir(`¿Eliminar la premiación "${nombre}"?`, {
      textoAceptar: 'Eliminar',
      destructivo: true,
    });
    if (confirmado) {
      this.premiacionesService.eliminar(id);
      this.formulario.quitarPremiacionDeSecciones(id);
    }
  }
}
