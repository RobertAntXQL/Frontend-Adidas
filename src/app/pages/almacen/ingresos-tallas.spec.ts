import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Almacen } from './almacen';
import { Producto } from '../../models/producto.model';
import { MovimientoRequest } from '../../models/movimiento.model';
import { producto } from '../../testing/fixtures';

const API = environment.apiUrl + '/api';
const categoria = { idCategoria: 'C001', nombre: 'Calzado', tipoTalla: 'NUMERICA' as const };
const zona = { idAlma: 'A1', letraZona: 'A', descripcion: 'Tienda' };
const adizero = producto({
  idProd: 'ADI42',
  codigo: 'ADIZERO-EVO-SL',
  nombre: 'ZAPATILLAS ADIZERO EVO SL',
  talla: '42',
});
const variantes = ['40', '41', '43'].map((talla) => ({
  ...adizero,
  idProd: 'ADI' + talla,
  codigo: 'ADIZERO-EVO-SL-' + talla,
  talla,
}));

describe('Ingresos de almacén distribuidos por talla', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  function almacen(catalogo: Producto[] = variantes) {
    const c = TestBed.runInInjectionContext(() => new Almacen());
    c.productos.set(catalogo);
    c.categorias.set([categoria]);
    c.almacenes.set([zona]);
    c.idAlma.set(zona.idAlma);
    c.motivo.set('Ingreso de lote');
    c.alElegirProducto(catalogo[0].idProd);
    return c;
  }
  function refrescar(catalogo: Producto[], movimiento: MovimientoRequest) {
    http.expectOne(API + '/productos').flush(catalogo);
    http.expectOne(API + '/categorias').flush([categoria]);
    http.expectOne(API + '/almacenes').flush([zona]);
    http.expectOne(API + '/proveedores').flush([]);
    http.expectOne(API + '/movimientos').flush([
      {
        movimiento: { ...movimiento, idMovi: 'M1', fecha: '2026-12-02T10:00:00', idUsuario: 'U1' },
        items: movimiento.items.map((i, n) => ({
          idMovDet: 'D' + n,
          idMovi: 'M1',
          idProduc: i.idProd,
          cantidad: i.cantidad,
          precio: i.precio,
        })),
      },
    ]);
  }
  it('reparte los 12 pares desde los controles visibles y actualiza cada talla en el historial', async () => {
    const fixture = TestBed.createComponent(Almacen);
    fixture.detectChanges();
    http.expectOne(API + '/productos').flush(variantes);
    http.expectOne(API + '/categorias').flush([categoria]);
    http.expectOne(API + '/almacenes').flush([zona]);
    http.expectOne(API + '/proveedores').flush([]);
    http.expectOne(API + '/movimientos').flush([]);
    const c = fixture.componentInstance;
    c.tab.set('operacion');
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const select = el.querySelector<HTMLSelectElement>('#productoOperacion')!;
    expect(select.options).toHaveLength(2);
    select.value = 'ADI40';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();
    for (const [talla, cantidad] of [
      ['40', 4],
      ['41', 3],
      ['43', 5],
    ] as const) {
      const input = el.querySelector<HTMLInputElement>('input[data-talla="' + talla + '"]')!;
      input.value = String(cantidad);
      input.dispatchEvent(new Event('input'));
    }
    const motivo = el.querySelector<HTMLInputElement>('#motivoOperacion')!;
    motivo.value = 'Lote de doce pares';
    motivo.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(c.totalIngreso()).toBe(12);
    expect(el.querySelector<HTMLInputElement>('#totalIngreso')?.value).toBe('12');
    el.querySelector<HTMLButtonElement>('.operacion-linea > button')!.click();
    c.registrar();
    const post = http.expectOne(API + '/movimientos');
    const body = post.request.body as MovimientoRequest;
    expect(body.tipo).toBe('Entrada');
    expect(body.items).toEqual([
      { idProd: 'ADI40', cantidad: 4, precio: 80 },
      { idProd: 'ADI41', cantidad: 3, precio: 80 },
      { idProd: 'ADI43', cantidad: 5, precio: 80 },
    ]);
    post.flush({});
    refrescar(
      variantes.map((p, i) => ({ ...p, stock: p.stock + [4, 3, 5][i] })),
      body,
    );
    await fixture.whenStable();
    fixture.detectChanges();
    expect(c.tab()).toBe('historial');
    expect(c.filas().map((f) => [f.producto?.talla, f.detalle.cantidad])).toEqual([
      ['40', 4],
      ['41', 3],
      ['43', 5],
    ]);
    expect(c.productos().map((p) => p.stock)).toEqual([7, 6, 8]);
    expect(el.textContent).toContain('Talla 43');
  });
  it('incorpora las tallas que faltan en un Adizero registrado solo en 42 y envía una entrada conjunta', async () => {
    const c = almacen([adizero]);
    for (const [talla, cantidad] of [
      ['40', 4],
      ['41', 3],
      ['43', 5],
    ] as const) {
      c.cantidadPorTalla(c.tallasIngreso().find((f) => f.talla === talla)!.clave, cantidad);
    }
    c.registrar();
    http.expectOne(API + '/productos').flush([adizero]);
    await Promise.resolve();
    for (const p of variantes) {
      const alta = http.expectOne(API + '/productos');
      expect(alta.request.method).toBe('POST');
      expect(alta.request.body).toMatchObject({
        codigo: p.codigo,
        talla: p.talla,
        nombre: p.nombre,
        color: p.color,
        precioVenta: 120,
      });
      expect(alta.request.body).not.toHaveProperty('stock');
      alta.flush({ ...p, stock: 0 });
      await Promise.resolve();
    }
    await Promise.resolve();
    const entrada = http.expectOne(API + '/movimientos');
    expect(
      entrada.request.body.items.map((i: { idProd: string; cantidad: number }) => [
        i.idProd,
        i.cantidad,
      ]),
    ).toEqual([
      ['ADI40', 4],
      ['ADI41', 3],
      ['ADI43', 5],
    ]);
    expect(entrada.request.body.items).not.toContainEqual(
      expect.objectContaining({ idProd: 'ADI42' }),
    );
    entrada.flush({}, { status: 400, statusText: 'Bad Request' });
    expect(c.items()).toHaveLength(3);
  });
  it.each([-1, 1.5, 2147483648, NaN])(
    'rechaza la cantidad inválida %s sin registrar un ingreso parcial',
    (cantidad) => {
      const c = almacen();
      c.cantidadPorTalla('ADI40', 4);
      c.cantidadPorTalla('ADI41', cantidad);
      c.registrar();
      expect(c.items()).toHaveLength(0);
      expect(c.errorItem()).toContain('41');
      http.expectNone(API + '/movimientos');
    },
  );
  it('admite otra talla y conserva las líneas de otro modelo en el mismo ingreso', () => {
    const campus = producto({ idProd: 'CAM48', talla: '48' });
    const c = almacen([...variantes, campus]);
    c.cantidadPorTalla('ADI40', 4);
    c.agregar();
    c.alElegirProducto('CAM48');
    c.cantidadPorTalla('CAM48', 8);
    c.registrar();
    const entrada = http.expectOne(API + '/movimientos');
    expect(entrada.request.body.items).toEqual([
      { idProd: 'ADI40', cantidad: 4, precio: 80 },
      { idProd: 'CAM48', cantidad: 8, precio: 80 },
    ]);
    entrada.flush({}, { status: 400, statusText: 'Bad Request' });
    expect(c.totalOperacion()).toBe(12);
  });
  it('reutiliza una talla creada cuando se pierde su respuesta y reanuda sin repetir altas ni ingresos', async () => {
    const c = almacen([adizero]);
    c.cantidadPorTalla('talla-40', 4);
    c.cantidadPorTalla('talla-41', 8);
    c.registrar();
    http.expectOne(API + '/productos').flush([adizero]);
    await Promise.resolve();
    http.expectOne(API + '/productos').flush({ ...variantes[0], stock: 0 });
    await Promise.resolve();
    http.expectOne(API + '/productos').error(new ProgressEvent('error'));
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(c.guardando()).toBe(false);
    expect(c.items()[0].idProd).toBe('ADI40');
    http.expectNone(API + '/movimientos');
    c.registrar();
    http
      .expectOne(API + '/productos')
      .flush([adizero, ...variantes.slice(0, 2).map((p) => ({ ...p, stock: 0 }))]);
    await Promise.resolve();
    await Promise.resolve();
    const entrada = http.expectOne(API + '/movimientos');
    expect(entrada.request.body.items.map((i: { idProd: string }) => i.idProd)).toEqual([
      'ADI40',
      'ADI41',
    ]);
    entrada.flush({}, { status: 400, statusText: 'Bad Request' });
  });
  it('comprueba el historial si se pierde la confirmación del movimiento y evita enviarlo otra vez', () => {
    const c = almacen();
    c.cantidadPorTalla('ADI40', 12);
    c.registrar();
    const entrada = http.expectOne(API + '/movimientos');
    const body = entrada.request.body;
    entrada.error(new ProgressEvent('error'));
    expect(c.verificarMovimiento()).toBe(true);
    c.registrar();
    http.expectNone(API + '/movimientos');
    c.comprobarMovimiento();
    http.expectOne(API + '/movimientos').flush([{ movimiento: { motivo: body.motivo } }]);
    refrescar(variantes, body);
    expect(c.verificarMovimiento()).toBe(false);
    expect(c.items()).toHaveLength(0);
  });
  it('distingue códigos antiguos de una misma talla y permite tallas en letras y talla única', () => {
    const doble = { ...variantes[0], idProd: 'OTRO40', codigo: 'OTRO-40' };
    const c = almacen([...variantes, doble]);
    expect(c.tallasIngreso().filter((t) => t.talla === '40')).toHaveLength(2);
    c.cantidadPorTalla('OTRO40', 2);
    c.agregar();
    expect(c.items().map((i) => i.idProd)).toEqual(['OTRO40']);
    c.quitar('OTRO40');
    c.categorias.set([{ idCategoria: 'C2', nombre: 'Medias', tipoTalla: 'LETRAS' }]);
    c.productos.set([producto({ idCategoria: 'C2', talla: 'S' })]);
    c.alElegirProducto('P001');
    expect(c.tallasIngreso().map((t) => t.talla)).toContain('M');
    c.cantidadPorTalla('P001', 3);
    c.agregar();
    expect(c.totalOperacion()).toBe(3);
    c.quitar('P001');
    c.categorias.set([{ idCategoria: 'C3', nombre: 'Mochilas', tipoTalla: 'SIN_TALLA' }]);
    c.productos.set([producto({ idCategoria: 'C3', talla: null })]);
    c.alElegirProducto('P001');
    expect(c.tallasIngreso().map((t) => t.talla)).toEqual(['Única']);
  });
});
