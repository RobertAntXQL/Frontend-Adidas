import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { VentaRequest, VentaResponse } from '../../models/venta.model';

@Injectable({ providedIn: 'root' })
export class VentaService {
  private http = inject(HttpClient);
  private readonly API_URL = `${environment.apiUrl}/api/ventas`;

  listar(): Observable<VentaResponse[]> {
    return this.http.get<VentaResponse[]>(this.API_URL);
  }

  obtener(idVenta: string): Observable<VentaResponse> {
    return this.http.get<VentaResponse>(`${this.API_URL}/${idVenta}`);
  }

  registrar(venta: VentaRequest): Observable<VentaResponse> {
    return this.http.post<VentaResponse>(this.API_URL, venta);
  }
}
