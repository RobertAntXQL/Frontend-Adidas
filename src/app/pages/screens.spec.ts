import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../environments/environment';
import { AuthService } from '../core/services/auth.service';
import { Layout } from '../core/components/layout/layout';
import { Productos } from './productos/productos';
import { ProductoSimilares } from './producto-similares/producto-similares';
import { Predicciones } from './predicciones/predicciones';
import { Perfil } from './perfil/perfil';
import { Tareas } from './tareas/tareas';
import { forecastApi, producto, usuario } from '../testing/fixtures';
const API = environment.apiUrl + '/api';
const categoria = { idCategoria: 'C001', nombre: 'Calzado', tipoTalla: 'NUMERICA' };
describe('Pantallas conectadas y diseño de IHC', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
  });
  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });
  it('muestra al vendedor catálogo, ventas, tareas y perfil y oculta almacén y predicción', async () => {
    TestBed.inject(AuthService).usuario.set(usuario('ROLE_VENDEDOR'));
    const f = TestBed.createComponent(Layout);
    f.detectChanges();
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('a[href="/ventas"]')).not.toBeNull();
    expect(el.querySelector('a[href="/tareas"]')).not.toBeNull();
    expect(el.querySelector('a[href="/perfil"]')).not.toBeNull();
    expect(el.querySelector('a[href="/predicciones"]')).toBeNull();
    expect(el.querySelector('a[href="/almacen"]')).toBeNull();
    expect(el.querySelector('img[alt="Adidas"]')).not.toBeNull();
  });
  it('agrupa tallas del mismo modelo y muestra tarjetas con unidades reales del catálogo', async () => {
    TestBed.inject(AuthService).usuario.set(usuario());
    const f = TestBed.createComponent(Productos);
    f.detectChanges();
    http
      .expectOne(API + '/productos')
      .flush([
        producto(),
        producto({ idProd: 'P002', codigo: 'CAMPUS-41', talla: '41', stock: 4 }),
      ]);
    http.expectOne(API + '/categorias').flush([categoria]);
    await f.whenStable();
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.product-card')).toHaveLength(1);
    expect(el.textContent).toContain('2 tallas');
    expect(el.textContent).toContain('DISPONIBLES: 7 U.');
    f.componentInstance.busqueda.set('41');
    f.detectChanges();
    expect(el.querySelectorAll('.product-card')).toHaveLength(1);
    f.componentInstance.busqueda.set('sin-coincidencias');
    f.detectChanges();
    expect(el.textContent).toContain('No hay productos para estos filtros');
  });
  it('no muestra un catálogo vacío como si estuviera cargado cuando falla la API', async () => {
    const f = TestBed.createComponent(Productos);
    f.detectChanges();
    http.expectOne(API + '/productos').flush({}, { status: 500, statusText: 'Error' });
    const cat = http.match(API + '/categorias');
    cat.forEach((r) => {
      if (!r.cancelled) r.flush([]);
    });
    await f.whenStable();
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar');
    expect(el.textContent).not.toContain('No hay productos para estos filtros');
  });
  it('filtra similares agotados y de otra categoría y usa el stock actualizado', async () => {
    TestBed.inject(AuthService).usuario.set(usuario());
    const f = TestBed.createComponent(ProductoSimilares);
    f.componentRef.setInput('producto', producto());
    f.detectChanges();
    http.expectOne(API + '/productos/P001/similares').flush([
      {
        id_prod: 'P002',
        nombre: 'Agotado',
        codigo: 'A',
        color: null,
        precio_venta: 100,
        stock: 99,
        imagen_url: null,
        similitud: 95,
      },
      {
        id_prod: 'P003',
        nombre: 'Medias',
        codigo: 'M',
        color: null,
        precio_venta: 20,
        stock: 5,
        imagen_url: null,
        similitud: 90,
      },
      {
        id_prod: 'P004',
        nombre: 'Nombre antiguo',
        codigo: 'OLD',
        color: null,
        precio_venta: 20,
        stock: 99,
        imagen_url: null,
        similitud: 80,
      },
    ]);
    http
      .expectOne(API + '/productos')
      .flush([
        producto(),
        producto({ idProd: 'P002', stock: 0 }),
        producto({ idProd: 'P003', idCategoria: 'C002' }),
        producto({ idProd: 'P004', nombre: 'Alternativa vigente', stock: 2, talla: '43' }),
      ]);
    await f.whenStable();
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.similar-card')).toHaveLength(1);
    expect(el.textContent).toContain('Alternativa vigente');
    expect(el.textContent).toContain('2 unidades disponibles');
    expect(el.textContent).toContain('43');
    expect(el.textContent).not.toContain('Nombre antiguo');
    expect(el.textContent).toContain('no probabilidad de compra');
  });
  it('presenta la ausencia de alternativas cuando la API devuelve una lista vacía', async () => {
    const f = TestBed.createComponent(ProductoSimilares);
    f.componentRef.setInput('producto', producto());
    f.detectChanges();
    http.expectOne(API + '/productos/P001/similares').flush([]);
    http.expectOne(API + '/productos').flush([producto()]);
    await f.whenStable();
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Sin alternativas disponibles');
    expect(f.nativeElement.textContent).toContain('No se encontraron otros modelos');
  });
  it('muestra el fallo del servicio con una opción de reintento al recibir 503', async () => {
    const f = TestBed.createComponent(ProductoSimilares);
    f.componentRef.setInput('producto', producto());
    f.detectChanges();
    http.expectOne(API + '/productos').flush([producto()]);
    http
      .expectOne(API + '/productos/P001/similares')
      .flush({}, { status: 503, statusText: 'Unavailable' });
    await f.whenStable();
    f.detectChanges();
    expect(f.nativeElement.querySelector('[role="alert"]').textContent).toContain('sin conexión');
    expect(f.nativeElement.textContent).toContain('Reintentar');
    expect(f.nativeElement.textContent).not.toContain('Sin alternativas disponibles');
  });
  it('renderiza demanda, métricas e historial y crea el enlace a reposición con cantidad', async () => {
    const f = TestBed.createComponent(Predicciones);
    f.detectChanges();
    http.expectOne(API + '/predicciones/historial').flush([]);
    http.expectOne(API + '/productos').flush([producto()]);
    await f.whenStable();
    f.componentInstance.generar();
    http.expectOne(API + '/predicciones/generar?horizonte=SEMANAL').flush(forecastApi);
    http.expectOne(API + '/predicciones/historial').flush([]);
    await f.whenStable();
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.textContent).toContain('UNIDADES FALTANTES ESTIMADAS');
    expect(el.textContent).toContain('Random Forest');
    expect(el.querySelector('a[href*="producto=P001"]')?.getAttribute('href')).toContain(
      'cantidad=7',
    );
    expect(el.textContent).toContain('Últimos 20 registros de productos');
    expect(el.textContent).not.toContain('F1');
  });
  it('el perfil muestra usuario y DNI de solo lectura y actualiza el nombre de sesión', async () => {
    TestBed.inject(AuthService).usuario.set(usuario());
    const f = TestBed.createComponent(Perfil);
    f.detectChanges();
    const perfil = {
      ...usuario(),
      dni: '12345678',
      fechaNacimiento: null,
      numeroCelu: null,
      direccion: null,
    };
    http.expectOne(API + '/perfil').flush(perfil);
    await f.whenStable();
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect((el.querySelector('#perfilUsuario') as HTMLInputElement).readOnly).toBe(true);
    expect((el.querySelector('#perfilDni') as HTMLInputElement).readOnly).toBe(true);
    f.componentInstance.datos.nombre = 'Ana';
    f.componentInstance.guardar({ invalid: false } as never);
    const req = http.expectOne(API + '/perfil');
    expect(req.request.body.nombre).toBe('Ana');
    expect(req.request.body).not.toHaveProperty('dni');
    req.flush({ ...perfil, nombre: 'Ana' });
    expect(TestBed.inject(AuthService).usuario()?.nombre).toBe('Ana');
  });
  it('un vendedor carga solo sus tareas sin consultar movimientos ni usuarios restringidos', async () => {
    TestBed.inject(AuthService).usuario.set(usuario('ROLE_VENDEDOR'));
    const f = TestBed.createComponent(Tareas);
    f.detectChanges();
    http.expectOne(API + '/tareas').flush([
      {
        idTarea: 'T1',
        titulo: 'Revisar vitrina',
        descripcion: null,
        estado: 'Pendiente',
        fecha: '2026-12-01T08:00:00',
        idUsuario: 'U001',
      },
    ]);
    http.expectOne(API + '/productos').flush([producto()]);
    http.expectNone(API + '/movimientos');
    http.expectNone(API + '/usuarios');
    await f.whenStable();
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Revisar vitrina');
    expect(f.nativeElement.textContent).not.toContain('Asignar tarea');
    expect(f.nativeElement.textContent).not.toContain('MOVIMIENTOS RECIENTES');
  });
});
