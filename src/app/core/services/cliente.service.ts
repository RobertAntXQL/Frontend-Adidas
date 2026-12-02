import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Cliente } from '../../models/cliente.model';

@Injectable({ providedIn: 'root' })
export class ClienteService {
  private http = inject(HttpClient);
  private readonly API_URL = `${environment.apiUrl}/api/clientes`;

  listar(): Observable<Cliente[]> {
    return this.http.get<Cliente[]>(this.API_URL);
  }
}
