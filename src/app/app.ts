import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './services/auth.service';
import { PeriodosService } from './services/periodos.service';
import { TemaService } from './services/tema.service';
import { ConfirmDialog } from './shared/confirm-dialog';
import { Icono } from './shared/icono';

interface EnlaceMenu {
  ruta: string;
  etiqueta: string;
  icono: string;
  orden: number;
}

interface GrupoMenu {
  titulo: string;
  enlaces: EnlaceMenu[];
}

/** Ancho a partir del cual el menú queda fijo como barra lateral (Tailwind `lg`). */
const CONSULTA_ESCRITORIO = '(min-width: 64rem)';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgTemplateOutlet, ConfirmDialog, Icono],
  templateUrl: './app.html',
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly tema = inject(TemaService);
  protected readonly periodos = inject(PeriodosService);
  private readonly router = inject(Router);

  private readonly drawer = viewChild<ElementRef<HTMLDialogElement>>('drawer');
  protected readonly drawerAbierto = signal(false);

  /** Hay menú lateral solo con sesión iniciada (login y /votar quedan sin él). */
  protected readonly conMenu = computed(() => this.grupos().length > 0);

  protected readonly iniciales = computed(() => {
    const nombre = this.auth.usuarioActual()?.nombre ?? '';
    return nombre
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((parte) => parte[0]?.toUpperCase() ?? '')
      .join('');
  });

  protected readonly grupos = computed<GrupoMenu[]>(() => {
    let grupos: { titulo: string; enlaces: Omit<EnlaceMenu, 'orden'>[] }[] = [];
    if (this.auth.esAdmin()) {
      grupos = [
        {
          titulo: 'General',
          enlaces: [
            { ruta: '/dashboard', etiqueta: 'Panel', icono: 'space_dashboard' },
            { ruta: '/cortometrajes', etiqueta: 'Cortometrajes', icono: 'movie' },
            { ruta: '/formulario', etiqueta: 'Formulario de evaluación', icono: 'checklist' },
            { ruta: '/resultados', etiqueta: 'Resultados', icono: 'leaderboard' },
          ],
        },
        {
          titulo: 'Premios y público',
          enlaces: [
            { ruta: '/premiaciones', etiqueta: 'Premiaciones', icono: 'emoji_events' },
            { ruta: '/votacion-publico', etiqueta: 'Votación del público', icono: 'how_to_vote' },
          ],
        },
        {
          titulo: 'Administración',
          enlaces: [
            { ruta: '/periodos', etiqueta: 'Periodos', icono: 'date_range' },
            { ruta: '/jueces', etiqueta: 'Jueces', icono: 'groups' },
          ],
        },
      ];
    } else if (this.auth.esJuez()) {
      grupos = [
        {
          titulo: 'Jurado',
          enlaces: [{ ruta: '/evaluar', etiqueta: 'Evaluar', icono: 'rate_review' }],
        },
      ];
    }

    let orden = 0;
    return grupos.map((grupo) => ({
      titulo: grupo.titulo,
      enlaces: grupo.enlaces.map((enlace) => ({ ...enlace, orden: orden++ })),
    }));
  });

  constructor() {
    this.router.events
      .pipe(filter((evento) => evento instanceof NavigationStart))
      .subscribe(() => this.cerrarDrawer());

    // Al pasar a escritorio el drawer modal sobra: la barra lateral ya es visible.
    const escritorio = matchMedia(CONSULTA_ESCRITORIO);
    const alCambiar = (evento: MediaQueryListEvent) => {
      if (evento.matches) this.cerrarDrawer();
    };
    escritorio.addEventListener('change', alCambiar);
    inject(DestroyRef).onDestroy(() => escritorio.removeEventListener('change', alCambiar));
  }

  protected abrirDrawer(): void {
    const dialogo = this.drawer()?.nativeElement;
    if (!dialogo || dialogo.open) return;
    dialogo.showModal();
    this.drawerAbierto.set(true);
  }

  protected cerrarDrawer(): void {
    this.drawer()?.nativeElement.close();
  }

  /** Clic fuera del panel: el objetivo es el propio <dialog> (zona del backdrop). */
  protected clicEnDrawer(evento: MouseEvent): void {
    if (evento.target === this.drawer()?.nativeElement) this.cerrarDrawer();
  }

  protected cambiarPeriodo(evento: Event): void {
    const id = (evento.target as HTMLSelectElement).value;
    if (id) this.periodos.seleccionar(id);
  }

  protected async cerrarSesion(): Promise<void> {
    this.cerrarDrawer();
    await this.auth.cerrarSesion();
    this.router.navigateByUrl('/login');
  }
}
