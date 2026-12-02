export interface Almacen {
  idAlma: string;
  letraZona: string;
  descripcion: string | null;
}
export type AlmacenRequest = Omit<Almacen, 'idAlma'>;
