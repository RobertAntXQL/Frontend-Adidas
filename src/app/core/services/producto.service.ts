import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Producto, ProductoRequest } from '../../models/producto.model';
import { ProductoSimilar } from '../../models/ml.model';

// Forma que devuelve el microservicio (snake_case)
interface ProductoSimilarApi {
  id_prod: string;
  codigo: string;
  nombre: string;
  color: string | null;
  precio_venta: number | null;
  stock: number;
  imagen_url: string | null;
  similitud: number;
}

@Injectable({ providedIn: 'root' })
export class ProductoService {
  private http = inject(HttpClient);
  private readonly API_URL = `${environment.apiUrl}/api/productos`;

  listar(): Observable<Producto[]> {
    return this.http.get<Producto[]>(this.API_URL);
  }

  obtener(idProd: string): Observable<Producto> {
    return this.http.get<Producto>(`${this.API_URL}/${idProd}`);
  }

  buscarPorCategoria(idCategoria: string): Observable<Producto[]> {
    const params = new HttpParams().set('categoria', idCategoria);
    return this.http.get<Producto[]>(`${this.API_URL}/buscar-avanzado`, { params });
  }

  crear(producto: ProductoRequest): Observable<Producto> {
    return this.http.post<Producto>(this.API_URL, producto);
  }

  actualizar(idProd: string, producto: ProductoRequest): Observable<Producto> {
    return this.http.put<Producto>(`${this.API_URL}/${idProd}`, producto);
  }

  // "También te puede interesar" (similitud del coseno, TF-IDF)
  similares(idProd: string): Observable<ProductoSimilar[]> {
    return this.http.get<ProductoSimilarApi[]>(`${this.API_URL}/${idProd}/similares`).pipe(
      map((lista) =>
        lista.map((s) => ({
          idProd: s.id_prod,
          codigo: s.codigo,
          nombre: s.nombre,
          color: s.color,
          precioVenta: s.precio_venta,
          stock: s.stock,
          imagenUrl: s.imagen_url,
          similitud: s.similitud,
        })),
      ),
    );
  }
}
