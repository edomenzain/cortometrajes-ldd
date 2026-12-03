import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { DOCUMENT, NgOptimizedImage } from '@angular/common';
import { FormField, form, required } from '@angular/forms/signals';
import { SafeResourceUrl } from '@angular/platform-browser';
import { CortometrajesService } from '../../services/cortometrajes.service';
import { CampanaMarketing, Cortometraje, RedSocial } from '../../models/cortometraje.model';
import { EmbedYoutube, idDeYoutube } from '../../shared/youtube';
import { Skeleton } from '../../shared/skeleton';
import { FieldError } from '../../shared/field-error';
import { Icono } from '../../shared/icono';
import { Modal } from '../../shared/modal';
import { ConfirmService } from '../../shared/confirm.service';
import { RedSocialIcono } from '../../shared/red-social-icono';
import { REDES_SOCIALES, colorRedSocial, etiquetaRedSocial } from '../../shared/red-social';

/** Minúsculas y sin acentos, para buscar sin importar tildes. */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

@Component({
  selector: 'app-cortometrajes-page',
  imports: [FormField, NgOptimizedImage, Skeleton, FieldError, Icono, RedSocialIcono, Modal],
  templateUrl: './cortometrajes-page.html',
})
export class CortometrajesPage {
  private readonly cortometrajes = inject(CortometrajesService);
  private readonly confirmar = inject(ConfirmService);
  private readonly embed = inject(EmbedYoutube);
  private readonly document = inject(DOCUMENT);
  private readonly modal = viewChild.required<Modal>('modal');

  protected readonly cargando = this.cortometrajes.cargando;
  protected readonly filasEsqueleto = [0, 1, 2];
  protected readonly redesSociales = REDES_SOCIALES;

  /** Orden estable por fecha de alta; el número de cada corto sale de aquí. */
  protected readonly lista = computed(() =>
    [...this.cortometrajes.cortometrajes()].sort((a, b) => (a.creadoEn ?? 0) - (b.creadoEn ?? 0)),
  );
  protected readonly busqueda = signal('');
  protected readonly filtrados = computed(() => {
    const termino = normalizar(this.busqueda().trim());
    const numerados = this.lista().map((corto, i) => ({ corto, numero: i + 1 }));
    if (!termino) return numerados;
    return numerados.filter(({ corto }) =>
      normalizar(`${corto.titulo} ${corto.director}`).includes(termino),
    );
  });

  /** Corto cuyo video se está reproduciendo (las tarjetas muestran miniatura hasta el clic). */
  protected readonly reproduciendoId = signal<string | null>(null);

  protected readonly modelo = signal({ titulo: '', descripcion: '', director: '', youtubeUrl: '' });
  protected readonly f = form(this.modelo, (path) => {
    required(path.titulo, { message: 'El título es obligatorio' });
    required(path.descripcion, { message: 'La descripción es obligatoria' });
    required(path.director, { message: 'El director es obligatorio' });
  });
  protected readonly miniaturaFormulario = computed(() => this.miniatura(this.modelo().youtubeUrl));
  protected readonly campanas = signal<CampanaMarketing[]>([]);
  protected readonly campanaRedSocial = signal<RedSocial | ''>('');
  protected readonly campanaLiga = signal('');
  protected readonly campanaLigaError = signal<string | null>(null);
  protected readonly redesDisponibles = computed(() =>
    this.redesSociales.filter((r) => !this.campanas().some((c) => c.redSocial === r.valor)),
  );

  protected readonly editandoId = signal<string | null>(null);

  protected etiquetaRedSocial(valor: RedSocial): string {
    return etiquetaRedSocial(valor);
  }

  protected colorRedSocial(valor: RedSocial | ''): string {
    return colorRedSocial(valor);
  }

  protected numero(n: number): string {
    return String(n).padStart(2, '0');
  }

  protected actualizarBusqueda(evento: Event): void {
    this.busqueda.set((evento.target as HTMLInputElement).value);
  }

  protected actualizarCampanaRedSocial(evento: Event): void {
    this.campanaRedSocial.set((evento.target as HTMLSelectElement).value as RedSocial | '');
  }

  protected actualizarCampanaLiga(evento: Event): void {
    this.campanaLiga.set((evento.target as HTMLInputElement).value);
    this.campanaLigaError.set(null);
  }

  private ligaValida(liga: string): boolean {
    try {
      const url = new URL(liga);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }

  protected miniatura(youtubeUrl: string | undefined): string | null {
    const videoId = idDeYoutube(youtubeUrl);
    return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;
  }

  protected urlEmbed(youtubeUrl: string | undefined): SafeResourceUrl | null {
    return this.embed.url(youtubeUrl, true);
  }

  protected reproducir(corto: Cortometraje): void {
    this.reproduciendoId.set(corto.id);
  }

  protected agregarCampana(): void {
    const redSocial = this.campanaRedSocial();
    const liga = this.campanaLiga().trim();
    if (!redSocial || !liga) return;
    if (!this.ligaValida(liga)) {
      this.campanaLigaError.set('Ingresa una liga válida (debe iniciar con http:// o https://).');
      return;
    }
    this.campanas.update((actuales) => [...actuales, { redSocial, liga }]);
    this.campanaRedSocial.set('');
    this.campanaLiga.set('');
    this.campanaLigaError.set(null);
  }

  protected quitarCampana(index: number): void {
    this.campanas.update((actuales) => actuales.filter((_, i) => i !== index));
  }

  /**
   * Se limpia al abrir (no al cerrar) para que el contenido no cambie
   * mientras corre la animación de salida del modal.
   */
  private prepararFormulario(corto?: Cortometraje): void {
    this.modelo.set({
      titulo: corto?.titulo ?? '',
      descripcion: corto?.descripcion ?? '',
      director: corto?.director ?? '',
      youtubeUrl: corto?.youtubeUrl ?? '',
    });
    this.f().reset();
    this.campanas.set(corto?.campanasMarketing ?? []);
    this.campanaRedSocial.set('');
    this.campanaLiga.set('');
    this.campanaLigaError.set(null);
    this.editandoId.set(corto?.id ?? null);
  }

  protected abrirNuevo(): void {
    this.prepararFormulario();
    this.modal().abrir();
  }

  protected editar(id: string): void {
    const corto = this.cortometrajes.porId(id);
    if (!corto) return;
    this.prepararFormulario(corto);
    this.modal().abrir();
  }

  protected guardar(): void {
    if (!this.f().valid()) {
      this.f().markAsTouched();
      this.enfocarPrimerError();
      return;
    }
    const id = this.editandoId();
    if (id) {
      this.cortometrajes.editar(id, { ...this.modelo(), campanas: this.campanas() });
    } else {
      this.cortometrajes.agregar({ ...this.modelo(), campanas: this.campanas() });
    }
    this.modal().cerrar();
  }

  private enfocarPrimerError(): void {
    const campos = [
      ['titulo', this.f.titulo],
      ['director', this.f.director],
      ['descripcion', this.f.descripcion],
    ] as const;
    const conError = campos.find(([, campo]) => campo().errors().length > 0);
    if (conError) this.document.getElementById(conError[0])?.focus();
  }

  protected async eliminar(corto: Cortometraje): Promise<void> {
    const ok = await this.confirmar.pedir(
      `¿Eliminar «${corto.titulo}»? Esta acción no se puede deshacer.`,
      {
        textoAceptar: 'Eliminar',
        destructivo: true,
      },
    );
    if (ok) this.cortometrajes.eliminar(corto.id);
  }
}
