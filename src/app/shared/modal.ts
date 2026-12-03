import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { Icono } from './icono';

let siguienteId = 0;

/**
 * Modal sobre `<dialog>` nativo: foco atrapado y Esc cierra. Hoja inferior en móvil,
 * centrado en `sm+` (estilos `.modal` en `styles.css`).
 *
 * Contenido: el cuerpo (desplazable) va por defecto; las acciones en un elemento con
 * atributo `pie`. Si el cuerpo es un `<form id="…">`, el botón de envío del pie se asocia
 * con `form="…"`. Clic fuera no cierra, para no perder lo escrito.
 */
@Component({
  selector: 'app-modal',
  imports: [Icono],
  template: `
    <dialog
      #dialogo
      class="modal"
      [class.modal-angosto]="ancho() === 'angosto'"
      [attr.aria-labelledby]="idTitulo"
      (close)="cerrado.emit()"
    >
      <div
        class="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6"
      >
        <div>
          @if (etiqueta()) {
            <p class="font-mono text-xs font-semibold tracking-widest text-accent-ink uppercase">
              {{ etiqueta() }}
            </p>
          }
          <h2 [id]="idTitulo" class="mt-0.5 text-xl font-bold text-foreground">{{ titulo() }}</h2>
        </div>
        <button
          type="button"
          (click)="cerrar()"
          aria-label="Cerrar"
          class="-mr-2 inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <app-icono nombre="close" class="text-[22px]" />
        </button>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
        <ng-content />
      </div>

      <div
        class="flex shrink-0 flex-col-reverse gap-2 border-t border-border bg-surface px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6"
      >
        <ng-content select="[pie]" />
      </div>
    </dialog>
  `,
  host: { class: 'contents' },
})
export class Modal {
  readonly titulo = input.required<string>();
  /** Texto pequeño sobre el título (p. ej. «Nuevo registro»). */
  readonly etiqueta = input('');
  readonly ancho = input<'normal' | 'angosto'>('normal');
  readonly cerrado = output<void>();

  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  protected readonly idTitulo = `modal-titulo-${siguienteId++}`;

  abrir(): void {
    const dialogo = this.dialogo().nativeElement;
    if (!dialogo.open) dialogo.showModal();
  }

  cerrar(): void {
    this.dialogo().nativeElement.close();
  }
}
