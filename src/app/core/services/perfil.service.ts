import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { CambioPasswordRequest, Perfil, PerfilRequest } from '../../models/perfil.model';

@Injectable({ providedIn: 'root' })
export class PerfilService {
  private http = inject(HttpClient);
  private url = environment.apiUrl + '/api/perfil';
  obtener() {
    return this.http.get<Perfil>(this.url);
  }
  actualizar(datos: PerfilRequest) {
    return this.http.put<Perfil>(this.url, datos);
  }
  cambiarPassword(datos: CambioPasswordRequest) {
    return this.http.patch<void>(this.url + '/password', datos);
  }
}
