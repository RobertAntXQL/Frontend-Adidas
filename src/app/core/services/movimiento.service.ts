import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { MovimientoRequest, MovimientoResponse } from '../../models/movimiento.model';

@Injectable({ providedIn: 'root' })
export class MovimientoService {
  private http = inject(HttpClient);
  private url = environment.apiUrl + '/api/movimientos';
  listar() {
    return this.http.get<MovimientoResponse[]>(this.url);
  }
  registrar(datos: MovimientoRequest) {
    return this.http.post<MovimientoResponse>(this.url, datos);
  }
}
