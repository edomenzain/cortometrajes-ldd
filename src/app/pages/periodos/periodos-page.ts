import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { FormField, form, required } from '@angular/forms/signals';
import { PeriodosService } from '../../services/periodos.service';
import { Skeleton } from '../../shared/skeleton';
import { FieldError } from '../../shared/field-error';
import { ConfirmService } from '../../shared/confirm.service';
import { Icono } from '../../shared/icono';
import { Modal } from '../../shared/modal';

interface ModeloPeriodo {
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
}

const MODELO_VACIO: ModeloPeriodo = { nombre: '', fechaInicio: '', fechaFin: '' };

@Component({
  selector: 'app-periodos-page',
  imports: [FormField, Skeleton, FieldError, Icono, Modal],
  templateUrl: './periodos-page.html',
})
export class PeriodosPage {
  private readonly periodosService = inject(PeriodosService);
  private readonly confirmar = inject(ConfirmService);
  private readonly document = inject(DOCUMENT);
  private readonly modal = viewChild.required<Modal>('modal');

  protected readonly lista = this.periodosService.ordenados;
  protected readonly cargando = this.periodosService.cargando;
  protected readonly activoId = computed(() => this.periodosService.activo()?.id);
  protected readonly seleccionadoId = computed(() => this.periodosService.seleccionado()?.id);
  protected readonly filasEsqueleto = [0, 1, 2];

  protected readonly editandoId = signal<string | null>(null);
  protected readonly modelo = signal<ModeloPeriodo>({ ...MODELO_VACIO });
  protected readonly f = form(this.modelo, (path) => {
    required(path.nombre, { message: 'El nombre es obligatorio' });
    required(path.fechaInicio, { message: 'La fecha de inicio es obligatoria' });
    required(path.fechaFin, { message: 'La fecha de fin es obligatoria' });
  });
  protected readonly errorRango = signal<string | null>(null);

  protected abrirNuevo(): void {
    this.modelo.set({ ...MODELO_VACIO });
    this.prepararModal(null);
  }

  protected editar(id: string): void {
    const periodo = this.periodosService.porId(id);
    if (!periodo) return;
    this.modelo.set({
      nombre: periodo.nombre,
      fechaInicio: this.aFechaInput(periodo.fechaInicio),
      fechaFin: this.aFechaInput(periodo.fechaFin),
    });
    this.prepararModal(id);
  }

  private prepararModal(id: string | null): void {
    this.f().reset();
    this.errorRango.set(null);
    this.editandoId.set(id);
    this.modal().abrir();
  }

  protected guardar(): void {
    if (!this.f().valid()) {
      this.f().markAsTouched();
      this.enfocarPrimerError();
      return;
    }
    const datos = this.modelo();
    const fechaInicio = new Date(datos.fechaInicio).getTime();
    const fechaFin = new Date(datos.fechaFin).getTime();
    if (fechaFin < fechaInicio) {
      this.errorRango.set('La fecha de fin no puede ser anterior a la de inicio.');
      this.document.getElementById('fecha-fin')?.focus();
      return;
    }
    this.errorRango.set(null);
    const id = this.editandoId();
    if (id) {
      this.periodosService.editar(id, { nombre: datos.nombre, fechaInicio, fechaFin });
    } else {
      this.periodosService.agregar({ nombre: datos.nombre, fechaInicio, fechaFin });
    }
    this.modal().cerrar();
  }

  private enfocarPrimerError(): void {
    const campos = [
      ['nombre', this.f.nombre],
      ['fecha-inicio', this.f.fechaInicio],
      ['fecha-fin', this.f.fechaFin],
    ] as const;
    const conError = campos.find(([, campo]) => campo().errors().length > 0);
    if (conError) this.document.getElementById(conError[0])?.focus();
  }

  protected async eliminar(id: string, nombre: string): Promise<void> {
    const confirmado = await this.confirmar.pedir(`¿Eliminar el periodo "${nombre}"?`, {
      textoAceptar: 'Eliminar',
      destructivo: true,
    });
    if (confirmado) {
      this.periodosService.eliminar(id);
    }
  }

  protected seleccionar(id: string): void {
    this.periodosService.seleccionar(id);
  }

  protected formatearFecha(ms: number): string {
    return new Date(ms).toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  private aFechaInput(ms: number): string {
    return new Date(ms).toISOString().slice(0, 10);
  }
}
