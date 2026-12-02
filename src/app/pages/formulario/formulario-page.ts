import { Component, computed, inject } from '@angular/core';
import { EvaluacionesService } from '../../services/evaluaciones.service';
import { FormularioService } from '../../services/formulario.service';
import { PremiacionesService } from '../../services/premiaciones.service';
import { ConfirmService } from '../../shared/confirm.service';
import { Skeleton } from '../../shared/skeleton';
import { Icono } from '../../shared/icono';
import { AltaRapida } from '../../shared/alta-rapida';

@Component({
  selector: 'app-formulario-page',
  imports: [Skeleton, Icono, AltaRapida],
  templateUrl: './formulario-page.html',
})
export class FormularioPage {
  private readonly formulario = inject(FormularioService);
  private readonly premiacionesService = inject(PremiacionesService);
  private readonly evaluaciones = inject(EvaluacionesService);
  private readonly confirmar = inject(ConfirmService);
  protected readonly secciones = this.formulario.secciones;
  protected readonly premiaciones = this.premiacionesService.premiaciones;
  protected readonly cargando = computed(
    () =>
      this.formulario.cargando() ||
      this.premiacionesService.cargando() ||
      this.evaluaciones.cargando(),
  );
  protected readonly filasEsqueleto = [0, 1, 2];

  protected agregarSeccion(nombre: string): void {
    this.formulario.agregarSeccion(nombre);
  }

  protected async eliminarSeccion(seccionId: string, nombre: string): Promise<void> {
    const archivar = this.formulario.seccionTieneDatos(seccionId);
    const confirmado = await this.confirmar.pedir(
      archivar
        ? `La sección "${nombre}" ya tiene calificaciones. Se archivará: los jueces ya no la verán, pero las evaluaciones anteriores y sus resultados se conservan.`
        : `Se eliminará la sección "${nombre}" y sus criterios. Esta acción no se puede deshacer.`,
      { textoAceptar: archivar ? 'Archivar sección' : 'Eliminar sección', destructivo: !archivar },
    );
    if (!confirmado) return;
    await this.formulario.eliminarSeccion(seccionId);
  }

  protected seccionTieneDatos(seccionId: string): boolean {
    return this.formulario.seccionTieneDatos(seccionId);
  }

  protected criterioTieneDatos(criterioId: string): boolean {
    return this.formulario.criterioTieneDatos(criterioId);
  }

  protected restaurarSeccion(seccionId: string): void {
    this.formulario.restaurarSeccion(seccionId);
  }

  protected agregarCriterio(seccionId: string, input: HTMLInputElement): void {
    if (!input.value.trim()) {
      input.focus();
      return;
    }
    this.formulario.agregarCriterio(seccionId, input.value);
    input.value = '';
    input.focus();
  }

  protected async eliminarCriterio(
    seccionId: string,
    criterioId: string,
    texto: string,
  ): Promise<void> {
    const archivar = this.formulario.criterioTieneDatos(criterioId);
    const confirmado = await this.confirmar.pedir(
      archivar
        ? `El criterio "${texto}" ya tiene calificaciones. Se archivará: los jueces ya no lo verán, pero las evaluaciones anteriores y sus resultados se conservan.`
        : `Se eliminará el criterio "${texto}". Esta acción no se puede deshacer.`,
      {
        textoAceptar: archivar ? 'Archivar criterio' : 'Eliminar criterio',
        destructivo: !archivar,
      },
    );
    if (!confirmado) return;
    await this.formulario.eliminarCriterio(seccionId, criterioId);
  }

  protected restaurarCriterio(seccionId: string, criterioId: string): void {
    this.formulario.restaurarCriterio(seccionId, criterioId);
  }

  protected alternarPremiacion(
    seccionId: string,
    premiacionId: string,
    seleccionada: boolean,
  ): void {
    this.formulario.alternarPremiacion(seccionId, premiacionId, seleccionada);
  }
}
