export type Horizonte = 'SEMANAL' | 'MENSUAL';

export interface MetricasModelo {
  semanasEntrenamiento: number;
  semanasPrueba: number;
  mae: number;
  rmse: number;
}

export interface ItemPrediccion {
  idProd: string;
  codigo: string;
  nombre: string;
  talla: string | null;
  stockActual: number;
  cantidadEstimada: number;
  deficitEstimado: number;
}

export interface Pronostico {
  algoritmo: string;
  horizonte: string;
  periodoObjetivo: string;
  metricas: MetricasModelo;
  predicciones: ItemPrediccion[];
}

// Registro guardado en MySQL (GET /api/predicciones/historial)
export interface PrediccionGuardada {
  idPrediccion: string;
  idProd: string;
  horizonte: string;
  periodoObjetivo: string;
  cantidadEstimada: number;
  stockActual: number;
  deficitEstimado: number;
  maeModelo: number | null;
  fechaGeneracion: string;
}

export interface ProductoSimilar {
  idProd: string;
  codigo: string;
  nombre: string;
  color: string | null;
  precioVenta: number | null;
  stock: number;
  imagenUrl: string | null;
  similitud: number; // porcentaje 0-100
}
