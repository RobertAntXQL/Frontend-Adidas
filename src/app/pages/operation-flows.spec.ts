import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../environments/environment';
import { Ventas } from './ventas/ventas';
import { Pedidos } from './pedidos/pedidos';
import { Almacen } from './almacen/almacen';
import { Predicciones } from './predicciones/predicciones';
import { producto, forecastApi } from '../testing/fixtures';
const API = environment.apiUrl + '/api';
describe('Flujos de ventas, inventario y demanda', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });
  function venta() {
    const c = TestBed.runInInjectionContext(() => new Ventas());
    c.productos.set([producto()]);
    c.idAlma.set('A001');
    c.productoSel.set('P001');
    return c;
  }
  it('impide agregar unidades que superan el stock y cantidades fraccionarias', () => {
    const c = venta();
    c.cantidad.set(4);
    c.agregarItem();
    expect(c.items()).toHaveLength(0);
    expect(c.errorItem()).toContain('Stock insuficiente');
    c.cantidad.set(1.5);
    c.agregarItem();
    expect(c.items()).toHaveLength(0);
    http.expectNone(API + '/ventas');
  });
  it('agrupa el mismo producto en una línea respetando el stock acumulado', () => {
    const c = venta();
    c.cantidad.set(2);
    c.agregarItem();
    c.productoSel.set('P001');
    c.cantidad.set(1);
    c.agregarItem();
    expect(c.items()).toHaveLength(1);
    expect(c.items()[0].cantidad).toBe(3);
    expect(c.total()).toBe(360);
    c.productoSel.set('P001');
    c.agregarItem();
    expect(c.items()[0].cantidad).toBe(3);
    expect(c.errorItem()).toContain('Stock insuficiente');
  });
  it('envía una sola venta ante doble clic, usa el total confirmado y refresca stock', () => {
    const c = venta();
    c.cantidad.set(2);
    c.agregarItem();
    c.guardarVenta();
    c.guardarVenta();
    const req = http.expectOne(API + '/ventas');
    expect(req.request.body.items).toEqual([{ idProd: 'P001', cantidad: 2 }]);
    expect(req.request.body.items[0]).not.toHaveProperty('precio');
    req.flush({ venta: { idVenta: 'V1' }, items: [], total: 260 });
    expect(c.mensaje()).toContain('260');
    expect(c.items()).toHaveLength(0);
    http.expectOne(API + '/ventas').flush([]);
    http.expectOne(API + '/productos').flush([producto({ stock: 1, precioVenta: 130 })]);
    expect(c.productos()[0].stock).toBe(1);
    expect(c.guardando()).toBe(false);
  });
  it('conserva el carrito y vuelve a consultar stock ante un conflicto 409', () => {
    const c = venta();
    c.agregarItem();
    c.guardarVenta();
    http
      .expectOne(API + '/ventas')
      .flush({ message: 'Stock insuficiente' }, { status: 409, statusText: 'Conflict' });
    http.expectOne(API + '/productos').flush([producto({ stock: 0 })]);
    expect(c.items()).toHaveLength(1);
    expect(c.error()).toContain('Stock insuficiente');
    expect(c.guardando()).toBe(false);
  });
  it('no envía una venta vacía o sin almacén', () => {
    const c = venta();
    c.guardarVenta();
    expect(c.error()).toContain('al menos');
    c.agregarItem();
    c.idAlma.set('');
    c.guardarVenta();
    expect(c.error()).toContain('almacén');
    http.expectNone(API + '/ventas');
  });
  it('impide pedidos con productos duplicados o precios inválidos', () => {
    const c = TestBed.runInInjectionContext(() => new Pedidos());
    c.productos.set([producto()]);
    c.productoSel.set('P001');
    c.precio.set(-1);
    c.agregarItem();
    expect(c.items()).toHaveLength(0);
    c.precio.set(80);
    c.agregarItem();
    c.productoSel.set('P001');
    c.precio.set(80);
    c.agregarItem();
    expect(c.items()).toHaveLength(1);
    expect(c.errorItem()).toContain('ya está');
  });
  it('exige un almacén para recibir pedidos y evita un segundo POST simultáneo', () => {
    const c = TestBed.runInInjectionContext(() => new Pedidos());
    const pedido = {
      pedido: { idPedido: 'PE1', estado: 'Pendiente' },
      items: [],
      total: 80,
    } as never;
    c.recibir(pedido);
    expect(c.error()).toContain('almacén');
    http.expectNone(API + '/pedidos/PE1/recibir');
    c.idAlmaRecepcion.set('A001');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    c.recibir(pedido);
    c.recibir(pedido);
    const req = http.expectOne(API + '/pedidos/PE1/recibir');
    expect(req.request.body).toEqual({ idAlma: 'A001' });
    req.flush({ pedido: { idPedido: 'PE1', estado: 'Recibido' }, items: [], total: 80 });
    http.expectOne(API + '/pedidos').flush([]);
    http.expectOne(API + '/productos').flush([producto({ stock: 4 })]);
    expect(c.productos()[0].stock).toBe(4);
  });
  it('no registra una salida superior al stock y conserva el borrador ante 409', () => {
    const c = TestBed.runInInjectionContext(() => new Almacen());
    c.productos.set([producto()]);
    c.tipo.set('Salida');
    c.productoSel.set('P001');
    c.cantidad.set(4);
    c.agregar();
    expect(c.items()).toHaveLength(0);
    c.cantidad.set(2);
    c.agregar();
    c.idAlma.set('A001');
    c.motivo.set('Ajuste');
    c.registrar();
    http
      .expectOne(API + '/movimientos')
      .flush({ message: 'Stock insuficiente' }, { status: 409, statusText: 'Conflict' });
    expect(c.items()).toHaveLength(1);
    expect(c.guardando()).toBe(false);
    expect(c.error()).toContain('Stock insuficiente');
  });
  it('no duplica el cálculo de demanda y prioriza productos con déficit', () => {
    const c = TestBed.runInInjectionContext(() => new Predicciones());
    c.generar();
    c.generar();
    const req = http.expectOne(API + '/predicciones/generar?horizonte=SEMANAL');
    req.flush({
      ...forecastApi,
      predicciones: [
        { ...forecastApi.predicciones[0], id_prod: 'P002', deficit_estimado: 0 },
        forecastApi.predicciones[0],
      ],
    });
    http.expectOne(API + '/predicciones/historial').flush([]);
    expect(c.ordenadas()[0].idProd).toBe('P001');
    expect(c.totalDeficit()).toBe(7);
    c.soloDeficit.set(true);
    expect(c.visibles()).toHaveLength(1);
    expect(c.generando()).toBe(false);
  });
  it('muestra error de cálculo sin inventar resultados cuando falla el servicio', () => {
    const c = TestBed.runInInjectionContext(() => new Predicciones());
    c.generar();
    http
      .expectOne(API + '/predicciones/generar?horizonte=SEMANAL')
      .flush({ message: 'Traceback interno' }, { status: 500, statusText: 'Error' });
    expect(c.resultado()).toBeNull();
    expect(c.error()).not.toContain('Traceback');
    expect(c.error()).toContain('No se pudo calcular');
    expect(c.generando()).toBe(false);
  });
  it.each([422, 503])('informa el estado %s de demanda sin inventar predicciones', (status) => {
    const c = TestBed.runInInjectionContext(() => new Predicciones());
    c.generar();
    http
      .expectOne(API + '/predicciones/generar?horizonte=SEMANAL')
      .flush(
        { message: 'Historial insuficiente. Se necesitan nueve semanas completas.' },
        { status, statusText: 'Rejected' },
      );
    expect(c.resultado()).toBeNull();
    expect(c.generando()).toBe(false);
    expect(c.error()).toContain(status === 422 ? 'Historial insuficiente' : 'sin conexión');
  });
});
