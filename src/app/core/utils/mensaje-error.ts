import { HttpErrorResponse } from '@angular/common/http';

export function mensajeError(err: HttpErrorResponse, porDefecto: string): string {
  if (err.status === 0) return 'No se pudo conectar con el servidor.';
  if (err.status === 401) return 'La sesión terminó. Inicia sesión nuevamente.';
  if (err.status === 403) return 'No tienes permiso para esta acción.';
  if (err.status >= 500) return porDefecto;

  const campos = err.error?.errors;
  if (campos && typeof campos === 'object') return Object.values(campos).map(String).join(' ');

  return typeof err.error?.message === 'string' ? err.error.message : porDefecto;
}
