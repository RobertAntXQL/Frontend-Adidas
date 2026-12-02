import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Almacen, AlmacenRequest } from '../../models/almacen.model';

@Injectable({ providedIn: 'root' })
export class AlmacenService {
  private http = inject(HttpClient);
  private readonly API_URL = `${environment.apiUrl}/api/almacenes`;

  listar(): Observable<Almacen[]> {
    return this.http.get<Almacen[]>(this.API_URL);
  }
  crear(datos: AlmacenRequest) {
    return this.http.post<Almacen>(this.API_URL, datos);
  }
  actualizar(id: string, datos: AlmacenRequest) {
    return this.http.put<Almacen>(this.API_URL + '/' + encodeURIComponent(id), datos);
  }
  eliminar(id: string) {
    return this.http.delete<void>(this.API_URL + '/' + encodeURIComponent(id));
  }
}
