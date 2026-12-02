import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PedidoRequest, PedidoResponse } from '../../models/pedido.model';

@Injectable({ providedIn: 'root' })
export class PedidoService {
  private http = inject(HttpClient);
  private readonly API_URL = `${environment.apiUrl}/api/pedidos`;

  listar(): Observable<PedidoResponse[]> {
    return this.http.get<PedidoResponse[]>(this.API_URL);
  }

  obtener(idPedido: string): Observable<PedidoResponse> {
    return this.http.get<PedidoResponse>(`${this.API_URL}/${idPedido}`);
  }

  crear(pedido: PedidoRequest): Observable<PedidoResponse> {
    return this.http.post<PedidoResponse>(this.API_URL, pedido);
  }

  // Registra la entrada de mercadería en el almacén indicado
  recibir(idPedido: string, idAlma: string): Observable<PedidoResponse> {
    return this.http.post<PedidoResponse>(`${this.API_URL}/${idPedido}/recibir`, { idAlma });
  }

  cancelar(idPedido: string): Observable<PedidoResponse> {
    return this.http.post<PedidoResponse>(`${this.API_URL}/${idPedido}/cancelar`, {});
  }
}
