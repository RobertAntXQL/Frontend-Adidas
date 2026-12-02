import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { environment } from '../../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const token = auth.getToken();
  const base = environment.apiUrl.replace(/\/$/, '') + '/api/';
  const esApiPropia = req.url.startsWith(base);
  const esLogin = req.url.split('?')[0] === base + 'auth/login';

  const peticion =
    token && esApiPropia && !esLogin
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(peticion).pipe(
    catchError((error) => {
      // Token vencido o inválido: cerrar sesión y volver al login
      if (error.status === 401 && esApiPropia && !esLogin) {
        auth.logout();
        router.navigate(['/login'], { queryParams: { motivo: 'sesion' } });
      }
      return throwError(() => error);
    }),
  );
};
