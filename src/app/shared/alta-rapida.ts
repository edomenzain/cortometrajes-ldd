import { Component, computed, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { Icono } from './icono';
import { FieldError } from './field-error';

let siguienteId = 0;

/**
 * Alta de un registro de un solo campo sin abrir modal: escribir + Enter.
 * El campo se limpia y conserva el foco para capturar varios seguidos.
 */
@Component({
  selector: 'app-alta-rapida',
  imports: [FormField, Icono, FieldError],
  template: `
    <form
      (submit)="$event.preventDefault(); enviar()"
      novalidate
      class="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4 card-shadow sm:p-5"
    >
      <label [for]="idCampo" class="text-sm font-semibold text-foreground">{{ etiqueta() }}</label>
      <div class="flex gap-2">
        <input
          #campo
          [id]="idCampo"
          type="text"
          [formField]="f.texto"
          [placeholder]="placeholder()"
          autocomplete="off"
          enterkeyhint="done"
          [attr.aria-invalid]="mostrarError()"
          [attr.aria-describedby]="idAyuda"
          class="h-11 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
        <button
          type="submit"
          [attr.aria-label]="textoBoton()"
          class="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-content transition-colors duration-150 hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-5"
        >
          <app-icono nombre="add" class="text-[20px]" />
          <span class="hidden sm:inline">Agregar</span>
        </button>
      </div>
      @if (mostrarError()) {
        <app-field-error>Escribe un nombre antes de agregar.</app-field-error>
      } @else {
        <p [id]="idAyuda" class="text-xs text-muted-foreground">
          Presiona <kbd class="font-mono font-semibold">Enter</kbd> para agregar. Puedes capturar
          varios seguidos.
        </p>
      }
      <p class="sr-only" aria-live="polite">{{ anuncio() }}</p>
    </form>
  `,
})
export class AltaRapida {
  readonly etiqueta = input.required<string>();
  readonly placeholder = input('');
  readonly textoBoton = input('Agregar');
  readonly agregar = output<string>();

  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  protected readonly idCampo = `alta-rapida-${siguienteId++}`;
  protected readonly idAyuda = `${this.idCampo}-ayuda`;

  protected readonly modelo = signal({ texto: '' });
  protected readonly f = form(this.modelo);
  private readonly intentoVacio = signal(false);
  protected readonly mostrarError = computed(
    () => this.intentoVacio() && !this.modelo().texto.trim(),
  );
  protected readonly anuncio = signal('');

  protected enviar(): void {
    const texto = this.modelo().texto.trim();
    if (!texto) {
      this.intentoVacio.set(true);
      this.campo().nativeElement.focus();
      return;
    }
    this.agregar.emit(texto);
    this.anuncio.set(`«${texto}» agregado.`);
    this.intentoVacio.set(false);
    this.modelo.set({ texto: '' });
    this.f().reset();
    this.campo().nativeElement.focus();
  }
}
