import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PrediccionService } from './prediccion.service';
import { ProductoService } from './producto.service';
import { MovimientoService } from './movimiento.service';
import { TareaService } from './tarea.service';
import { PerfilService } from './perfil.service';
import { ProveedorService } from './proveedor.service';
import { PedidoService } from './pedido.service';
import { forecastApi, producto } from '../../testing/fixtures';
const API = environment.apiUrl + '/api';
describe('Contratos REST del backend original', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('envía POST semanal y convierte los nombres snake_case del pronóstico', async () => {
    const p = firstValueFrom(TestBed.inject(PrediccionService).generar('SEMANAL'));
    const req = http.expectOne(API + '/predicciones/generar?horizonte=SEMANAL');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush(forecastApi);
    const r = await p;
    expect(r.periodoObjetivo).toBe('Semana de prueba');
    expect(r.metricas).toEqual({ semanasEntrenamiento: 26, semanasPrueba: 4, mae: 2.5, rmse: 3.2 });
    expect(r.predicciones[0]).toEqual({
      idProd: 'P001',
      codigo: 'CAMPUS-40',
      nombre: 'ZAPATILLAS CAMPUS',
      talla: '40',
      stockActual: 3,
      cantidadEstimada: 10,
      deficitEstimado: 7,
    });
  });
  it('conserva demanda y déficit cero y admite el horizonte mensual', async () => {
    const p = firstValueFrom(TestBed.inject(PrediccionService).generar('MENSUAL'));
    http
      .expectOne(API + '/predicciones/generar?horizonte=MENSUAL')
      .flush({
        ...forecastApi,
        horizonte: 'MENSUAL',
        predicciones: [
          { ...forecastApi.predicciones[0], cantidad_estimada: 0, deficit_estimado: 0 },
        ],
      });
    expect((await p).predicciones[0].cantidadEstimada).toBe(0);
  });
  it('lee el historial con campos camelCase sin inventar ejecuciones', async () => {
    const fila = {
      idPrediccion: 'F1',
      idProd: 'P001',
      horizonte: 'SEMANAL',
      periodoObjetivo: 'Semana',
      cantidadEstimada: 10,
      stockActual: 3,
      deficitEstimado: 7,
      maeModelo: null,
      fechaGeneracion: '2026-12-01T10:00:00',
    };
    const p = firstValueFrom(TestBed.inject(PrediccionService).historial());
    http.expectOne(API + '/predicciones/historial').flush([fila]);
    expect(await p).toEqual([fila]);
  });
  it('lee la lista de similares devuelta por Spring Boot y conserva un precio cero', async () => {
    const p = firstValueFrom(TestBed.inject(ProductoService).similares('P001'));
    http
      .expectOne(API + '/productos/P001/similares')
      .flush([
        {
          id_prod: 'P002',
          codigo: 'X',
          nombre: 'Otro',
          color: null,
          precio_venta: 0,
          stock: 5,
          imagen_url: null,
          similitud: 86.3,
        },
      ]);
    expect((await p)[0]).toEqual({
      idProd: 'P002',
      codigo: 'X',
      nombre: 'Otro',
      color: null,
      precioVenta: 0,
      stock: 5,
      imagenUrl: null,
      similitud: 86.3,
    });
  });
  it('propaga un error de recomendación en lugar de convertirlo en lista vacía', async () => {
    const p = firstValueFrom(TestBed.inject(ProductoService).similares('P001'));
    const assertion = expect(p).rejects.toMatchObject({ status: 503 });
    http
      .expectOne(API + '/productos/P001/similares')
      .flush({ message: 'Servicio no disponible' }, { status: 503, statusText: 'Unavailable' });
    await assertion;
  });
  it('manda movimientos con idProd y lee idProduc en el detalle de respuesta', async () => {
    const datos = {
      tipo: 'Entrada' as const,
      idAlma: 'A001',
      idProv: null,
      motivo: 'Abastecimiento',
      items: [{ idProd: 'P001', cantidad: 4, precio: null }],
    };
    const p = firstValueFrom(TestBed.inject(MovimientoService).registrar(datos));
    const req = http.expectOne(API + '/movimientos');
    expect(req.request.body).toEqual(datos);
    req.flush({
      movimiento: { idMovi: 'M1', tipo: 'Entrada' },
      items: [{ idMovDet: 'D1', idProduc: 'P001', cantidad: 4, precio: null }],
    });
    expect((await p).items[0].idProduc).toBe('P001');
  });
  it('actualiza tareas con PATCH y el estado exacto En progreso', async () => {
    const p = firstValueFrom(TestBed.inject(TareaService).cambiarEstado('T1', 'En progreso'));
    const req = http.expectOne(API + '/tareas/T1/estado');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ estado: 'En progreso' });
    req.flush({ idTarea: 'T1', estado: 'En progreso' });
    expect((await p).estado).toBe('En progreso');
  });
  it('actualiza solo los campos permitidos del perfil', async () => {
    const datos = {
      nombre: 'Ana',
      apellido: 'Pérez',
      fechaNacimiento: null,
      numeroCelu: '999111222',
      direccion: null,
    };
    const p = firstValueFrom(TestBed.inject(PerfilService).actualizar(datos));
    const req = http.expectOne(API + '/perfil');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(datos);
    expect(req.request.body).not.toHaveProperty('autoridad');
    req.flush(datos);
    await p;
  });
  it('cambia la contraseña por PATCH y acepta respuesta 204', async () => {
    const p = firstValueFrom(
      TestBed.inject(PerfilService).cambiarPassword({
        passwordActual: 'actual-prueba',
        passwordNueva: 'nueva-prueba',
      }),
    );
    const req = http.expectOne(API + '/perfil/password');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      passwordActual: 'actual-prueba',
      passwordNueva: 'nueva-prueba',
    });
    req.flush(null, { status: 204, statusText: 'No Content' });
    await p;
  });
  it('actualiza proveedores y gestiona el DELETE con 204', async () => {
    const datos = {
      rucDni: '20123456789',
      razonSocial: 'Proveedor de prueba',
      contacto: null,
      telefono: null,
      email: null,
      direccion: null,
      ciudad: null,
      pais: null,
    };
    const servicio = TestBed.inject(ProveedorService);
    const p = firstValueFrom(servicio.actualizar('PR1', datos));
    const req = http.expectOne(API + '/proveedores/PR1');
    expect(req.request.method).toBe('PUT');
    req.flush({ idProv: 'PR1', ...datos });
    await p;
    const borrado = firstValueFrom(servicio.eliminar('PR1'));
    const del = http.expectOne(API + '/proveedores/PR1');
    expect(del.request.method).toBe('DELETE');
    del.flush(null, { status: 204, statusText: 'No Content' });
    await borrado;
  });
  it('recibe un pedido mediante POST con el almacén en el cuerpo', async () => {
    const p = firstValueFrom(TestBed.inject(PedidoService).recibir('PE1', 'A001'));
    const req = http.expectOne(API + '/pedidos/PE1/recibir');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ idAlma: 'A001' });
    req.flush({ pedido: { idPedido: 'PE1', estado: 'Recibido' }, items: [], total: 0 });
    expect((await p).pedido.estado).toBe('Recibido');
  });
  it('registra productos sin permitir una modificación directa de stock', async () => {
    const { idProd, stock, ...datos } = producto();
    const p = firstValueFrom(TestBed.inject(ProductoService).crear(datos));
    const req = http.expectOne(API + '/productos');
    expect(req.request.body).not.toHaveProperty('stock');
    expect(req.request.method).toBe('POST');
    req.flush({ ...datos, idProd, stock: 0 });
    expect((await p).stock).toBe(0);
  });
});
