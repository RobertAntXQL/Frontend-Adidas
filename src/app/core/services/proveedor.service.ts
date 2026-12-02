import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Proveedor, ProveedorRequest } from '../../models/proveedor.model';

@Injectable({ providedIn: 'root' })
export class ProveedorService {
  private http = inject(HttpClient);
  private readonly API_URL = `${environment.apiUrl}/api/proveedores`;

  listar(): Observable<Proveedor[]> {
    return this.http.get<Proveedor[]>(this.API_URL);
  }

  crear(datos: ProveedorRequest) {
    return this.http.post<Proveedor>(this.API_URL, datos);
  }
  actualizar(id: string, datos: ProveedorRequest) {
    return this.http.put<Proveedor>(this.API_URL + '/' + encodeURIComponent(id), datos);
  }
  eliminar(id: string) {
    return this.http.delete<void>(this.API_URL + '/' + encodeURIComponent(id));
  }
}
