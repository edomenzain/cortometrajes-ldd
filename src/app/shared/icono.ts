import { Component, input } from '@angular/core';

/**
 * Icono de Google Material Symbols (Rounded). Decorativo: siempre `aria-hidden`.
 * Tamaño con utilidades `text-[Npx]`; `relleno` activa la variante rellena.
 */
@Component({
  selector: 'app-icono',
  template: '{{ nombre() }}',
  host: {
    class: 'icono',
    'aria-hidden': 'true',
    translate: 'no',
    '[class.icono-relleno]': 'relleno()',
  },
})
export class Icono {
  readonly nombre = input.required<string>();
  readonly relleno = input(false);
}
