import {
  afterNextRender,
  Component,
  computed,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { FormField, form, required } from '@angular/forms/signals';
import { AuthService } from '../../services/auth.service';
import { CortometrajesService } from '../../services/cortometrajes.service';
import { EvaluacionesService } from '../../services/evaluaciones.service';
import { JuecesService } from '../../services/jueces.service';
import { Skeleton } from '../../shared/skeleton';
import { Alert } from '../../shared/alert';
import { FieldError } from '../../shared/field-error';
import { ConfirmService } from '../../shared/confirm.service';
import { Icono } from '../../shared/icono';
import { Modal } from '../../shared/modal';
import { EdicionEnLinea } from '../../shared/edicion-en-linea';

interface FilaJuez {
  id: string;
  nombre: string;
  email: string;
  evaluados: number;
  total: number;
  pendientes: string[];
}

@Component({
  selector: 'app-jueces-page',
  imports: [FormField, Skeleton, Alert, FieldError, Icono, Modal, EdicionEnLinea],
  templateUrl: './jueces-page.html',
})
export class JuecesPage {
  private readonly auth = inject(AuthService);
  private readonly cortometrajes = inject(CortometrajesService);
  private readonly evaluaciones = inject(EvaluacionesService);
  private readonly confirmar = inject(ConfirmService);
  private readonly jueces = inject(JuecesService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly modalNuevo = viewChild.required<Modal>('modalNuevo');
  private readonly modalCorreo = viewChild.required<Modal>('modalCorreo');

  protected readonly juecesOtrosPeriodos = this.jueces.deOtrosPeriodos;

  protected readonly cargando = computed(
    () =>
      this.auth.cargandoUsuarios() || this.cortometrajes.cargando() || this.evaluaciones.cargando(),
  );
  protected readonly filasEsqueleto = [0, 1, 2];

  protected readonly modelo = signal({ nombre: '', email: '', password: '' });
  protected readonly f = form(this.modelo, (path) => {
    required(path.nombre, { message: 'El nombre es obligatorio' });
    required(path.email, { message: 'El email es obligatorio' });
    required(path.password, { message: 'La contraseña es obligatoria' });
  });

  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly editandoId = signal<string | null>(null);
  protected readonly errorEdicion = signal<string | null>(null);
  protected readonly guardandoEdicion = signal(false);

  protected readonly enviandoResetId = signal<string | null>(null);
  protected readonly errorReset = signal<string | null>(null);
  /** Juez al que se acaba de enviar el correo de restablecimiento (aviso de éxito). */
  protected readonly resetEnviado = signal<FilaJuez | null>(null);

  protected readonly correoPreview = signal<{ nombre: string; email: string } | null>(null);
  protected readonly copiado = signal(false);

  protected readonly textoCorreo = computed(() => {
    const juez = this.correoPreview();
    if (!juez) return '';
    const enlace = `${location.origin}/login`;
    return (
      `Asunto: Acceso como juez — Cortometrajes Diseño Digital y Producción Audiovisual\n\n` +
      `Estimado(a) ${juez.nombre},\n\n` +
      `Has sido seleccionado(a) como juez para evaluar los cortometrajes de Proceso de Producción Audiovisual 2026. ` +
      `A continuación tus accesos:\n\n` +
      `Liga de ingreso: ${enlace}\n` +
      `Usuario: ${juez.email}\n` +
      `Contraseña: (ingresa aquí la contraseña que le asignaste)\n\n` +
      `Ingresa con estos datos para comenzar a evaluar los cortometrajes.\n` +
      `Es muy importante que visualices y evalúes el 100% de los cortometrajes.\n` +
      `Al final del correo se anexa un PDF con las instrucciones.\n\n` +
      `Saludos,\nEquipo de Proceso de Producción Audiovisual 2026`
    );
  });

  protected readonly filas = computed<FilaJuez[]>(() => {
    const cortos = this.cortometrajes.cortometrajes();
    return this.jueces.delPeriodo().map((juez) => {
      const propias = this.evaluaciones.porJuez(juez.id);
      const evaluadosIds = new Set(propias.map((e) => e.cortometrajeId));
      return {
        id: juez.id,
        nombre: juez.nombre,
        email: juez.email,
        evaluados: evaluadosIds.size,
        total: cortos.length,
        pendientes: cortos.filter((c) => !evaluadosIds.has(c.id)).map((c) => c.titulo),
      };
    });
  });

  protected abrirNuevo(): void {
    this.modelo.set({ nombre: '', email: '', password: '' });
    this.f().reset();
    this.error.set(null);
    this.modalNuevo().abrir();
  }

  protected async agregar(): Promise<void> {
    if (!this.f().valid()) {
      this.f().markAsTouched();
      const campos = [
        ['nombre', this.f.nombre],
        ['email', this.f.email],
        ['password', this.f.password],
      ] as const;
      const conError = campos.find(([, campo]) => campo().errors().length > 0);
      if (conError) this.document.getElementById(conError[0])?.focus();
      return;
    }
    this.error.set(null);
    this.enviando.set(true);
    const resultado = await this.jueces.agregar(this.modelo());
    this.enviando.set(false);
    if (!resultado.ok) {
      this.error.set(resultado.error ?? 'No se pudo agregar el juez.');
      return;
    }
    this.modalNuevo().cerrar();
  }

  protected abrirPreviewCorreo(juez: FilaJuez): void {
    this.correoPreview.set({ nombre: juez.nombre, email: juez.email });
    this.copiado.set(false);
    this.modalCorreo().abrir();
  }

  protected async copiarCorreo(): Promise<void> {
    await navigator.clipboard.writeText(this.textoCorreo());
    this.copiado.set(true);
  }

  protected async enviarResetPassword(juez: FilaJuez): Promise<void> {
    this.errorReset.set(null);
    this.resetEnviado.set(null);
    const confirmado = await this.confirmar.pedir(
      `¿Enviar a ${juez.email} un correo para restablecer su contraseña? Podrá definir una nueva desde la liga del correo.`,
      { textoAceptar: 'Enviar correo' },
    );
    if (!confirmado) return;
    this.enviandoResetId.set(juez.id);
    const resultado = await this.auth.enviarResetPassword(juez.email);
    this.enviandoResetId.set(null);
    if (!resultado.ok) {
      this.errorReset.set(resultado.error ?? 'No se pudo enviar el correo.');
      return;
    }
    this.resetEnviado.set(juez);
  }

  protected editar(id: string): void {
    this.errorEdicion.set(null);
    this.editandoId.set(id);
  }

  protected async guardarEdicion(id: string, nombre: string): Promise<void> {
    this.guardandoEdicion.set(true);
    this.errorEdicion.set(null);
    const resultado = await this.auth.editarJuez(id, nombre);
    this.guardandoEdicion.set(false);
    if (!resultado.ok) {
      this.errorEdicion.set(resultado.error ?? 'No se pudo guardar el nombre.');
      return;
    }
    this.cerrarEdicion(id);
  }

  /** Sale del modo edición y devuelve el foco al botón de editar de la tarjeta. */
  protected cerrarEdicion(id: string): void {
    this.editandoId.set(null);
    afterNextRender(() => this.document.getElementById(`editar-juez-${id}`)?.focus(), {
      injector: this.injector,
    });
  }

  protected async quitar(id: string, nombre: string): Promise<void> {
    const tieneEvaluaciones = this.evaluaciones.porJuez(id).length > 0;
    const aviso = tieneEvaluaciones
      ? `${nombre} ya tiene evaluaciones en este periodo. Si lo quitas ya no podrá evaluar aquí ni contará en el avance; sus evaluaciones se conservan. ¿Quitarlo del periodo?`
      : `¿Quitar a ${nombre} de este periodo? Su cuenta se conserva y puedes volver a agregarlo.`;
    const confirmado = await this.confirmar.pedir(aviso, {
      textoAceptar: 'Quitar del periodo',
      destructivo: true,
    });
    if (confirmado) {
      await this.jueces.quitarDelPeriodo(id);
    }
  }

  protected async agregarAlPeriodo(id: string): Promise<void> {
    await this.jueces.agregarAlPeriodo(id);
  }
}
