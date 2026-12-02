import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginRequest, LoginResponse, Usuario } from '../../models/auth.model';

import { CarritoService } from './carrito.service';

const TOKEN_KEY = 'token';
const USER_KEY = 'usuario';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private carrito = inject(CarritoService);
  private http = inject(HttpClient);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly API_URL = `${environment.apiUrl}/api/auth`;

  usuario = signal<Usuario | null>(this.leerUsuario());

  login(credenciales: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.API_URL}/login`, credenciales).pipe(
      tap((resp) => {
        this.carrito.vaciar();
        if (this.isBrowser) {
          localStorage.setItem(TOKEN_KEY, resp.token);
          localStorage.setItem(USER_KEY, JSON.stringify(resp.usuario));
        }
        this.usuario.set(resp.usuario);
      }),
    );
  }

  logout(): void {
    this.carrito.vaciar();
    if (this.isBrowser) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
    this.usuario.set(null);
  }

  getToken(): string | null {
    return this.isBrowser ? localStorage.getItem(TOKEN_KEY) : null;
  }

  isAuthenticated(): boolean {
    const token = this.getToken();
    if (!token || !this.usuario()) return false;
    try {
      const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const { exp } = JSON.parse(atob(payload));
      if (typeof exp === 'number' && exp * 1000 > Date.now()) return true;
    } catch {
      /* La verificación de la firma corresponde al backend. */
    }
    this.logout();
    return false;
  }

  actualizarUsuario(datos: Partial<Usuario>): void {
    const actual = this.usuario();
    if (!actual) return;
    const actualizado = { ...actual, ...datos };
    this.usuario.set(actualizado);
    if (this.isBrowser) localStorage.setItem(USER_KEY, JSON.stringify(actualizado));
  }

  hasRole(...autoridades: string[]): boolean {
    const actual = this.usuario()?.autoridad;
    return !!actual && autoridades.includes(actual);
  }

  private leerUsuario(): Usuario | null {
    if (!this.isBrowser) return null;
    try {
      const guardado = localStorage.getItem(USER_KEY);
      const usuario = guardado ? JSON.parse(guardado) : null;
      return usuario && typeof usuario.idUsu === 'string' && typeof usuario.autoridad === 'string'
        ? (usuario as Usuario)
        : null;
    } catch {
      return null;
    }
  }
}
