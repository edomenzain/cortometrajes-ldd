import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SafeResourceUrl } from '@angular/platform-browser';
import { AuthService } from '../../services/auth.service';
import { CortometrajesService } from '../../services/cortometrajes.service';
import { EvaluacionesService } from '../../services/evaluaciones.service';
import { JuecesService } from '../../services/jueces.service';
import { RedSocial } from '../../models/cortometraje.model';
import { EmbedYoutube } from '../../shared/youtube';
import { Skeleton } from '../../shared/skeleton';
import { RedSocialIcono } from '../../shared/red-social-icono';
import { colorRedSocial, etiquetaRedSocial } from '../../shared/red-social';

@Component({
  selector: 'app-evaluar-lista',
  imports: [RouterLink, Skeleton, RedSocialIcono],
  templateUrl: './evaluar-lista.html',
})
export class EvaluarLista {
  private readonly auth = inject(AuthService);
  private readonly cortometrajes = inject(CortometrajesService);
  private readonly evaluaciones = inject(EvaluacionesService);
  private readonly embed = inject(EmbedYoutube);
  private readonly jueces = inject(JuecesService);
  protected readonly lista = this.cortometrajes.cortometrajes;
  protected readonly cargando = computed(
    () =>
      this.cortometrajes.cargando() || this.auth.cargandoUsuarios() || this.evaluaciones.cargando(),
  );
  protected readonly enPeriodo = this.jueces.usuarioActualEnPeriodo;
  protected readonly filasEsqueleto = [0, 1, 2];

  protected urlEmbed(youtubeUrl: string | undefined): SafeResourceUrl | null {
    return this.embed.url(youtubeUrl);
  }

  protected etiquetaRedSocial(valor: RedSocial): string {
    return etiquetaRedSocial(valor);
  }

  protected colorRedSocial(valor: RedSocial): string {
    return colorRedSocial(valor);
  }

  protected yaEvaluado(cortometrajeId: string): boolean {
    const juezId = this.auth.usuarioActual()?.id;
    return juezId ? this.evaluaciones.yaEvaluo(juezId, cortometrajeId) : false;
  }
}
