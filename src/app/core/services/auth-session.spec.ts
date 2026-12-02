import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter, UrlTree } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { authInterceptor } from '../interceptors/auth-interceptor';
import { authGuard, roleGuard } from '../guards/auth-guard';
import { token, usuario } from '../../testing/fixtures';
const API = environment.apiUrl + '/api';
describe('JWT, sesión y permisos', () => {
  let http: HttpTestingController;
  let auth: AuthService;
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });
  function entrar(rol = 'ROLE_ADMIN') {
    localStorage.setItem('token', token());
    localStorage.setItem('usuario', JSON.stringify(usuario(rol)));
    auth = TestBed.inject(AuthService);
  }
  it('envía las credenciales, conserva JWT y usuario y no persiste la contraseña', async () => {
    auth = TestBed.inject(AuthService);
    const p = firstValueFrom(auth.login({ username: 'prueba', password: 'solo-en-memoria' }));
    const req = http.expectOne(API + '/auth/login');
    expect(req.request.body).toEqual({ username: 'prueba', password: 'solo-en-memoria' });
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({ token: token(), tipo: 'Bearer', usuario: usuario() });
    await p;
    expect(auth.isAuthenticated()).toBe(true);
    expect(localStorage.getItem('usuario')).not.toContain('solo-en-memoria');
  });
  it('tolera un usuario almacenado como JSON inválido', () => {
    localStorage.setItem('usuario', '{roto');
    auth = TestBed.inject(AuthService);
    expect(auth.usuario()).toBeNull();
    expect(auth.isAuthenticated()).toBe(false);
  });
  it('elimina la sesión cuando vence el token', () => {
    entrar();
    localStorage.setItem('token', token(-5));
    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.usuario()).toBeNull();
    expect(localStorage.getItem('token')).toBeNull();
  });
  it('no considera válido un token mal formado', () => {
    entrar();
    localStorage.setItem('token', 'no-es-jwt');
    expect(auth.isAuthenticated()).toBe(false);
  });
  it('adjunta Bearer a las peticiones de la API propia', async () => {
    entrar();
    const p = firstValueFrom(TestBed.inject(HttpClient).get(API + '/productos'));
    const req = http.expectOne(API + '/productos');
    expect(req.request.headers.get('Authorization')).toBe('Bearer ' + auth.getToken());
    req.flush([]);
    await p;
  });
  it('no adjunta el token a un dominio que solo imita el prefijo del backend', async () => {
    entrar();
    const url = 'http://localhost:8080.ejemplo.invalid/api/productos';
    const p = firstValueFrom(TestBed.inject(HttpClient).get(url));
    const req = http.expectOne(url);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush([]);
    await p;
  });
  it('cierra la sesión por 401 de la API y redirige al login', async () => {
    entrar();
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const p = firstValueFrom(TestBed.inject(HttpClient).get(API + '/productos'));
    const assertion = expect(p).rejects.toMatchObject({ status: 401 });
    http
      .expectOne(API + '/productos')
      .flush({ message: 'Token expirado' }, { status: 401, statusText: 'Unauthorized' });
    await assertion;
    expect(auth.usuario()).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/login'], { queryParams: { motivo: 'sesion' } });
  });
  it('mantiene la sesión ante 401 de un servicio ajeno o 403 por permisos', async () => {
    entrar();
    for (const [url, status] of [
      ['https://otro.invalid/consulta', 401],
      [API + '/usuarios', 403],
    ] as const) {
      const p = firstValueFrom(TestBed.inject(HttpClient).get(url));
      const assertion = expect(p).rejects.toMatchObject({ status });
      http.expectOne(url).flush({}, { status, statusText: 'Error' });
      await assertion;
    }
    expect(auth.isAuthenticated()).toBe(true);
  });
  it('permite al vendedor entrar a ventas y le impide entrar a predicciones', () => {
    entrar('ROLE_VENDEDOR');
    const permitido = TestBed.runInInjectionContext(() =>
      roleGuard('ROLE_ADMIN', 'ROLE_VENDEDOR')({} as never, {} as never),
    );
    expect(permitido).toBe(true);
    const restringido = TestBed.runInInjectionContext(() =>
      roleGuard('ROLE_ADMIN', 'ROLE_ALMACENERO')({} as never, {} as never),
    );
    expect(TestBed.inject(Router).serializeUrl(restringido as UrlTree)).toBe('/productos');
  });
  it('redirige al login al entrar sin sesión a una ruta protegida', () => {
    auth = TestBed.inject(AuthService);
    const resultado = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(TestBed.inject(Router).serializeUrl(resultado as UrlTree)).toBe('/login');
  });
});
