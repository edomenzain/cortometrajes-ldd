import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { Icono } from './icono';
import { FieldError } from './field-error';

let siguienteId = 0;

/**
 * Edición de un solo campo dentro de la propia tarjeta, sin modal.
 * Enter guarda, Esc cancela. Toma el foco y selecciona el texto al aparecer.
 */
@Component({
  selector: 'app-edicion-en-linea',
  imports: [FormField, Icono, FieldError],
  template: `
    <form
      (submit)="$event.preventDefault(); enviar()"
      novalidate
      class="flex flex-col gap-1"
      [attr.aria-busy]="guardando()"
    >
      <div class="flex items-center gap-1">
        <label [for]="idCampo" class="sr-only">{{ etiqueta() }}</label>
        <input
          #campo
          [id]="idCampo"
          type="text"
          [formField]="f.texto"
          autocomplete="off"
          enterkeyhint="done"
          (keydown.escape)="$event.preventDefault(); cancelar.emit()"
          [attr.aria-invalid]="mostrarError() || !!error()"
          class="h-10 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-base font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
        <button
          type="submit"
          [disabled]="guardando()"
          aria-label="Guardar"
          title="Guardar (Enter)"
          class="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md bg-primary text-primary-content transition-colors duration-150 hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-50"
        >
          <app-icono nombre="check" class="text-[20px]" />
        </button>
        <button
          type="button"
          (click)="cancelar.emit()"
          aria-label="Cancelar"
          title="Cancelar (Esc)"
          class="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <app-icono nombre="close" class="text-[20px]" />
        </button>
      </div>
      @if (mostrarError()) {
        <app-field-error>No puede quedar vacío.</app-field-error>
      } @else if (error()) {
        <app-field-error>{{ error() }}</app-field-error>
      }
    </form>
  `,
  host: { class: 'block min-w-0 flex-1' },
})
export class EdicionEnLinea implements OnInit {
  readonly valor = input.required<string>();
  readonly etiqueta = input.required<string>();
  readonly guardando = input(false);
  readonly error = input<string | null>(null);
  readonly guardar = output<string>();
  readonly cancelar = output<void>();

  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  protected readonly idCampo = `edicion-en-linea-${siguienteId++}`;

  protected readonly modelo = signal({ texto: '' });
  protected readonly f = form(this.modelo);
  private readonly intentoVacio = signal(false);
  protected readonly mostrarError = computed(
    () => this.intentoVacio() && !this.modelo().texto.trim(),
  );

  constructor() {
    afterNextRender(() => {
      const campo = this.campo().nativeElement;
      campo.focus();
      campo.select();
    });
  }

  ngOnInit(): void {
    this.modelo.set({ texto: this.valor() });
  }

  protected enviar(): void {
    const texto = this.modelo().texto.trim();
    if (!texto) {
      this.intentoVacio.set(true);
      this.campo().nativeElement.focus();
      return;
    }
    if (texto === this.valor().trim()) {
      this.cancelar.emit();
      return;
    }
    this.guardar.emit(texto);
  }
}
