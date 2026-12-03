import { Service, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

export function idDeYoutube(url: string | undefined): string | null {
  if (!url) return null;
  const patrones = [/youtu\.be\/([\w-]{11})/, /[?&]v=([\w-]{11})/, /embed\/([\w-]{11})/];
  for (const patron of patrones) {
    const coincidencia = url.match(patron);
    if (coincidencia) return coincidencia[1];
  }
  return null;
}

/**
 * URLs de embed de YouTube con caché: devuelve siempre la misma instancia de
 * `SafeResourceUrl` para la misma URL. Sin esto, cada detección de cambios crea
 * un objeto nuevo, Angular reasigna `[src]` y el iframe se recarga (parpadeo negro).
 */
@Service()
export class EmbedYoutube {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly cache = new Map<string, SafeResourceUrl>();

  url(youtubeUrl: string | undefined, autoplay = false): SafeResourceUrl | null {
    const videoId = idDeYoutube(youtubeUrl);
    if (!videoId) return null;
    const src = `https://www.youtube.com/embed/${videoId}${autoplay ? '?autoplay=1' : ''}`;
    let seguro = this.cache.get(src);
    if (!seguro) {
      seguro = this.sanitizer.bypassSecurityTrustResourceUrl(src);
      this.cache.set(src, seguro);
    }
    return seguro;
  }
}
