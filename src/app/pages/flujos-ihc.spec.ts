import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NgForm } from '@angular/forms';
import { AuthService } from '../core/services/auth.service';
import { CarritoService } from '../core/services/carrito.service';
import { Productos } from './productos/productos';
import { Ventas } from './ventas/ventas';
import { Tareas } from './tareas/tareas';
import { AltaModelo } from './almacen/alta-modelo';
import { Proveedores } from './proveedores/proveedores';
import { producto, usuario } from '../testing/fixtures';
import { environment } from '../../environments/environment';

const API = environment.apiUrl + '/api';
const calzado = { idCategoria: 'C001', nombre: 'Calzado', tipoTalla: 'NUMERICA' };
const zona = { idAlma: 'A1', letraZona: 'A', descripcion: 'Tienda' };
const superstar = producto({
  idProd: 'SUP',
  codigo: 'SUPERSTAR-01',
  nombre: 'ZAPATILLAS SUPERSTAR',
  talla: '42',
});
const samba = producto({
  idProd: 'SAM41',
  codigo: 'SAMBA-OG-01',
  nombre: 'ZAPATILLAS SAMBA OG',
  talla: '41',
});
const samba48 = { ...samba, idProd: 'SAM48', codigo: 'SAMBA-48', talla: '48' };
const catalogo = [superstar, samba, samba48];
const valido = { invalid: false } as NgForm;

describe('Catálogo, similitud y operaciones de las pantallas de IHC', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'productos', component: Productos },
          { path: 'ventas', component: Ventas },
        ]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).usuario.set(usuario());
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    });
  });
  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });
  it('vende dos modelos en un solo POST tras elegir una alternativa por similitud y su talla', async () => {
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/productos', Productos);
    http.expectOne(API + '/productos').flush(catalogo);
    http.expectOne(API + '/categorias').flush([calzado]);
    const actualizar = async () => {
      await h.fixture.whenStable();
      h.detectChanges();
    };
    await actualizar();
    const el = () => h.routeNativeElement!;
    const pulsar = async (selector: string) => {
      const control = el().querySelector<HTMLElement>(selector);
      expect(control, selector).not.toBeNull();
      control!.click();
      await actualizar();
    };
    await pulsar('a[aria-label="Ver tallas de ZAPATILLAS SUPERSTAR"]');
    expect(el().querySelector<HTMLButtonElement>('.add-to-cart')?.disabled).toBe(true);
    expect(el().querySelector('button.size:disabled')?.textContent).toContain('36');
    await pulsar('button.size:not(:disabled)');
    await pulsar('.add-to-cart');
    expect(el().textContent).toContain('Ver compra (1)');
    await pulsar('button[aria-label="Ver similares de ZAPATILLAS SUPERSTAR"]');
    http.expectOne(API + '/productos/SUP/similares').flush(
      [superstar, samba, samba48].map((p, i) => ({
        id_prod: p.idProd,
        codigo: p.codigo,
        nombre: p.nombre,
        color: p.color,
        stock: p.stock,
        precio_venta: p.precioVenta,
        imagen_url: null,
        similitud: 99 - i,
      })),
    );
    http.expectOne(API + '/productos').flush(catalogo);
    await actualizar();
    expect(el().querySelectorAll('.similar-card')).toHaveLength(1);
    await pulsar('.similar-card a');
    expect(el().querySelector('h1')?.textContent).toContain('SAMBA');
    const t48 = [...el().querySelectorAll<HTMLButtonElement>('.size')].find(
      (c) => c.querySelector('strong')?.textContent === '48',
    )!;
    expect(t48.disabled).toBe(false);
    t48.click();
    await actualizar();
    await pulsar('.add-to-cart');
    expect(el().textContent).toContain('Ver compra (2)');
    await pulsar('a[href="/ventas"]');
    http.expectOne(API + '/ventas').flush([]);
    http.expectOne(API + '/productos').flush(catalogo);
    http.expectOne(API + '/clientes').flush([]);
    http.expectOne(API + '/almacenes').flush([zona]);
    await actualizar();
    expect(el().querySelectorAll('.items-list li')).toHaveLength(2);
    expect(el().querySelector('.items-list')?.textContent).toContain('Ver similares');
    expect(el().querySelector('.items-list')?.textContent).toContain('48');
    await pulsar('button.btn-primario');
    const post = http.expectOne((r) => r.url === API + '/ventas' && r.method === 'POST');
    expect(post.request.body.items).toEqual([
      { idProd: 'SUP', cantidad: 1 },
      { idProd: 'SAM48', cantidad: 1 },
    ]);
    post.flush({ venta: { idVenta: 'V1' }, items: [], total: 240 });
    http.expectOne(API + '/ventas').flush([]);
    http.expectOne(API + '/productos').flush(catalogo);
    await actualizar();
    expect(TestBed.inject(CarritoService).unidades()).toBe(0);
  });
  it('limpia la compra del trabajador al cerrar sesión', () => {
    const carrito = TestBed.inject(CarritoService);
    carrito.agregar(superstar);
    TestBed.inject(AuthService).logout();
    expect(carrito.unidades()).toBe(0);
  });
  function alta() {
    const f = TestBed.createComponent(AltaModelo);
    f.componentRef.setInput('categorias', [calzado]);
    f.componentRef.setInput('almacenes', [zona]);
    const a = f.componentInstance;
    Object.assign(a, {
      codigo: 'MOD',
      nombre: 'Modelo urbano de prueba',
      compra: 60,
      venta: 120,
      cantidades: { '38': 2, '42': 3 },
    });
    return a;
  }
  it('crea solo las tallas positivas y contabiliza un único movimiento de entrada', async () => {
    const a = alta();
    const hecho = vi.fn();
    a.guardado.subscribe(hecho);
    const fin = a.guardar(valido);
    http.expectOne(API + '/productos').flush([]);
    await Promise.resolve();
    for (const talla of ['38', '42']) {
      const req = http.expectOne(API + '/productos');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toMatchObject({ codigo: 'MOD-' + talla, talla });
      expect(req.request.body).not.toHaveProperty('stock');
      req.flush({ idProd: 'P' + talla });
      await Promise.resolve();
    }
    const movimiento = http.expectOne(API + '/movimientos');
    expect(movimiento.request.body).toMatchObject({
      tipo: 'Entrada',
      idAlma: 'A1',
      items: [
        { idProd: 'P38', cantidad: 2, precio: 60 },
        { idProd: 'P42', cantidad: 3, precio: 60 },
      ],
    });
    movimiento.flush({});
    await fin;
    expect(hecho).toHaveBeenCalledOnce();
  });
  it('reanuda un alta parcial sin volver a crear la primera talla', async () => {
    const a = alta();
    const primera = a.guardar(valido);
    http.expectOne(API + '/productos').flush([]);
    await Promise.resolve();
    http.expectOne(API + '/productos').flush({ idProd: 'P38' });
    await Promise.resolve();
    http.expectOne(API + '/productos').flush({}, { status: 503, statusText: 'Temporal' });
    await primera;
    http.expectNone(API + '/movimientos');
    const segunda = a.guardar(valido);
    http
      .expectOne(API + '/productos')
      .flush([producto({ idProd: 'P38', codigo: 'MOD-38', talla: '38', stock: 0 })]);
    await Promise.resolve();
    const siguiente = http.expectOne(API + '/productos');
    expect(siguiente.request.body.codigo).toBe('MOD-42');
    siguiente.flush({ idProd: 'P42' });
    await Promise.resolve();
    const mov = http.expectOne(API + '/movimientos');
    expect(mov.request.body.items).toHaveLength(2);
    mov.flush({});
    await segunda;
  });
  it('comprueba un acuse perdido en el historial sin enviar dos entradas', async () => {
    const a = alta();
    a.cantidades = { '42': 3 };
    const hecho = vi.fn();
    a.guardado.subscribe(hecho);
    const fin = a.guardar(valido);
    http.expectOne(API + '/productos').flush([]);
    await Promise.resolve();
    http.expectOne(API + '/productos').flush({ idProd: 'P42' });
    await Promise.resolve();
    const mov = http.expectOne(API + '/movimientos');
    const motivo = mov.request.body.motivo;
    mov.error(new ProgressEvent('error'));
    await fin;
    expect(a.verificarEntrada()).toBe(true);
    await a.guardar(valido);
    http.expectNone(API + '/movimientos');
    const revisar = a.comprobarEntrada();
    const get = http.expectOne(API + '/movimientos');
    expect(get.request.method).toBe('GET');
    get.flush([{ movimiento: { motivo } }]);
    await revisar;
    expect(hecho).toHaveBeenCalledOnce();
  });
  it('rechaza un código ya registrado sin aplicar el stock del formulario', async () => {
    const a = alta();
    const fin = a.guardar(valido);
    http.expectOne(API + '/productos').flush([producto({ codigo: 'MOD-38' })]);
    await fin;
    expect(a.error()).toContain('ya existe');
    http.expectNone(API + '/movimientos');
  });
  it('registra la solicitud al proveedor desde su propia pantalla', () => {
    const c = TestBed.runInInjectionContext(() => new Proveedores());
    c.productos.set([superstar]);
    c.proveedorPedido = 'PROV';
    c.productoPedido = 'SUP';
    c.cantidadPedido = 3;
    c.solicitarPedido();
    c.solicitarPedido();
    const p = http.expectOne(API + '/pedidos');
    expect(p.request.body).toEqual({
      idProv: 'PROV',
      observacion: null,
      items: [{ idProd: 'SUP', cantidad: 3, precioCompra: 80 }],
    });
    p.flush({});
    expect(c.mensaje()).toContain('Pedido solicitado');
  });
  it('guarda la casilla de la rutina y la restaura si la API rechaza el cambio', () => {
    const c = TestBed.runInInjectionContext(() => new Tareas());
    const t = {
      idTarea: 'T1',
      titulo: 'Revisar vitrina',
      descripcion: null,
      estado: 'Pendiente' as const,
      fecha: '2026-12-01',
      idUsuario: 'U1',
    };
    c.tareas.set([t]);
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = true;
    c.cambiarEstado(t, { target: check } as unknown as Event);
    const req = http.expectOne(API + '/tareas/T1/estado');
    expect(req.request.body.estado).toBe('Completada');
    req.flush({}, { status: 403, statusText: 'Forbidden' });
    expect(check.checked).toBe(false);
    expect(c.pendientes()).toBe(1);
  });
  it('mantiene guía y recepción vinculadas a la tarea asignada y al producto seleccionado', () => {
    const c = TestBed.runInInjectionContext(() => new Tareas());
    c.productos.set([superstar]);
    c.abrir(null, true);
    c.origen = 'Centro';
    c.destino = 'Jockey Plaza';
    c.cantidadGuia = 2;
    c.productoGuia = 'SUP';
    c.guardar(valido);
    const post = http.expectOne(API + '/tareas');
    const tarea = {
      ...post.request.body,
      idTarea: 'GUIA1',
      estado: 'Pendiente',
      fecha: '2026-12-01',
    };
    expect(tarea.titulo).toBe('Traslado · Centro → Jockey Plaza');
    expect(tarea.descripcion).toContain('SUPERSTAR-01');
    expect(tarea.descripcion).toContain('2 unidades');
    post.flush(tarea);
    http.expectOne(API + '/tareas').flush([tarea]);
    http.expectOne(API + '/productos').flush([superstar]);
    http.expectOne(API + '/movimientos').flush([]);
    expect(c.traslados()).toHaveLength(1);
    expect(c.rutina()).toHaveLength(0);
    c.guiaId.set('GUIA1');
    for (const estado of ['En progreso', 'Completada'] as const) {
      c.actualizarEstado(c.guia()!, estado);
      const patch = http.expectOne(API + '/tareas/GUIA1/estado');
      expect(patch.request.body).toEqual({ estado });
      patch.flush({ ...tarea, estado });
      expect(c.guia()?.estado).toBe(estado);
    }
    http.expectNone((r) => r.url === API + '/movimientos' && r.method === 'POST');
  });

  it('muestra solo talla única para una mochila y conserva el carrito al volver del detalle', async () => {
    const h = await RouterTestingHarness.create();
    const mochila = producto({
      idProd: 'M1',
      codigo: 'BOLSO',
      idCategoria: 'C3',
      nombre: 'MOCHILA',
      talla: null,
      imagenUrl: null,
    });
    await h.navigateByUrl('/productos?modelo=M1', Productos);
    http.expectOne(API + '/productos').flush([mochila]);
    http
      .expectOne(API + '/categorias')
      .flush([{ idCategoria: 'C3', nombre: 'Mochilas', tipoTalla: 'SIN_TALLA' }]);
    await h.fixture.whenStable();
    h.detectChanges();
    const botones = h.routeNativeElement!.querySelectorAll<HTMLButtonElement>('.size');
    expect(botones.length).toBe(1);
    expect(botones[0].textContent).toContain('Única');
    expect(h.routeNativeElement!.querySelector('img')?.getAttribute('src')).toBe(
      'producto-placeholder.svg',
    );
    botones[0].click();
    await h.fixture.whenStable();
    h.detectChanges();
    h.routeNativeElement!.querySelector<HTMLButtonElement>('.add-to-cart')!.click();
    await h.fixture.whenStable();
    h.detectChanges();
    expect(h.routeNativeElement!.textContent).toContain('Ver compra (1)');
  });
});
