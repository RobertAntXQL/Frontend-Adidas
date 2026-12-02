import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Horizonte, PrediccionGuardada, Pronostico } from '../../models/ml.model';

// Forma exacta que devuelve el backend (snake_case)
interface PronosticoApi {
  algoritmo: string;
  horizonte: string;
  periodo_objetivo: string;
  metricas_evaluacion: {
    semanas_entrenamiento: number;
    semanas_prueba: number;
    mae_pares: number;
    rmse_pares: number;
  };
  predicciones: {
    id_prod: string;
    codigo: string;
    nombre: string;
    talla: string | null;
    stock_actual: number;
    cantidad_estimada: number;
    deficit_estimado: number;
  }[];
}

@Injectable({ providedIn: 'root' })
export class PrediccionService {
  private http = inject(HttpClient);
  private readonly API_URL = `${environment.apiUrl}/api/predicciones`;

  generar(horizonte: Horizonte): Observable<Pronostico> {
    const params = new HttpParams().set('horizonte', horizonte);

    return this.http.post<PronosticoApi>(`${this.API_URL}/generar`, null, { params }).pipe(
      map((r) => ({
        algoritmo: r.algoritmo,
        horizonte: r.horizonte,
        periodoObjetivo: r.periodo_objetivo,
        metricas: {
          semanasEntrenamiento: r.metricas_evaluacion.semanas_entrenamiento,
          semanasPrueba: r.metricas_evaluacion.semanas_prueba,
          mae: r.metricas_evaluacion.mae_pares,
          rmse: r.metricas_evaluacion.rmse_pares,
        },
        predicciones: r.predicciones.map((p) => ({
          idProd: p.id_prod,
          codigo: p.codigo,
          nombre: p.nombre,
          talla: p.talla,
          stockActual: p.stock_actual,
          cantidadEstimada: p.cantidad_estimada,
          deficitEstimado: p.deficit_estimado,
        })),
      })),
    );
  }

  historial(): Observable<PrediccionGuardada[]> {
    return this.http.get<PrediccionGuardada[]>(`${this.API_URL}/historial`);
  }
}
