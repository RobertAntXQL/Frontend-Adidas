import { Producto } from '../models/producto.model';
import { Usuario } from '../models/auth.model';
export const API = 'http://localhost:8080/api';
export function producto(cambios: Partial<Producto> = {}): Producto {
  return {
    idProd: 'P001',
    idCategoria: 'C001',
    codigo: 'CAMPUS-40',
    nombre: 'ZAPATILLAS CAMPUS',
    talla: '40',
    color: 'Negro',
    precioCompra: 80,
    precioVenta: 120,
    stock: 3,
    stockMinimo: 8,
    imagenUrl: null,
    ...cambios,
  };
}
export function usuario(autoridad = 'ROLE_ADMIN'): Usuario {
  return {
    idUsu: 'U001',
    username: 'prueba',
    idTrab: 'T001',
    nombre: 'Usuario',
    apellido: 'Prueba',
    rol: autoridad,
    autoridad,
  };
}
export function token(segundos = 3600): string {
  return (
    btoa(JSON.stringify({ alg: 'HS256' })) +
    '.' +
    btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + segundos })) +
    '.firma-de-prueba'
  );
}
export const forecastApi = {
  algoritmo: 'Random Forest',
  horizonte: 'SEMANAL',
  periodo_objetivo: 'Semana de prueba',
  metricas_evaluacion: {
    semanas_entrenamiento: 26,
    semanas_prueba: 4,
    mae_pares: 2.5,
    rmse_pares: 3.2,
  },
  predicciones: [
    {
      id_prod: 'P001',
      codigo: 'CAMPUS-40',
      nombre: 'ZAPATILLAS CAMPUS',
      talla: '40',
      stock_actual: 3,
      cantidad_estimada: 10,
      deficit_estimado: 7,
    },
  ],
};
