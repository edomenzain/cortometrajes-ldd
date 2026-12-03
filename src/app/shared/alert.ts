import { Component, input } from '@angular/core';
import { Icono } from './icono';

@Component({
  selector: 'app-alert',
  imports: [Icono],
  template: `
    @if (mensaje()) {
      <p
        class="flex items-start gap-2 rounded-md border border-destructive/20 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        role="alert"
      >
        <app-icono nombre="error" class="mt-px text-[18px]" />
        <span>{{ mensaje() }}</span>
      </p>
    }
  `,
})
export class Alert {
  readonly mensaje = input<string | null | undefined>(null);
}
