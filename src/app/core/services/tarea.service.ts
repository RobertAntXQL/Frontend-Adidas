import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { EstadoTarea, Tarea, TareaRequest } from '../../models/tarea.model';

@Injectable({ providedIn: 'root' })
export class TareaService {
  private http = inject(HttpClient);
  private url = environment.apiUrl + '/api/tareas';
  listar() {
    return this.http.get<Tarea[]>(this.url);
  }
  crear(datos: TareaRequest) {
    return this.http.post<Tarea>(this.url, datos);
  }
  actualizar(id: string, datos: TareaRequest) {
    return this.http.put<Tarea>(this.url + '/' + encodeURIComponent(id), datos);
  }
  cambiarEstado(id: string, estado: EstadoTarea) {
    return this.http.patch<Tarea>(this.url + '/' + encodeURIComponent(id) + '/estado', { estado });
  }
  eliminar(id: string) {
    return this.http.delete<void>(this.url + '/' + encodeURIComponent(id));
  }
}
