export interface Movimiento {
  idMovi: string;
  fecha: string;
  tipo: 'Entrada' | 'Salida';
  idUsuario: string;
  idAlma: string;
  idProv: string | null;
  motivo: string;
}
export interface DetalleMovimiento {
  idMovDet: string;
  idMovi: string;
  idProduc: string;
  cantidad: number;
  precio: number | null;
}
export interface MovimientoResponse {
  movimiento: Movimiento;
  items: DetalleMovimiento[];
}
export interface MovimientoRequest {
  tipo: 'Entrada' | 'Salida';
  idAlma: string;
  idProv: string | null;
  motivo: string;
  items: { idProd: string; cantidad: number; precio: number | null }[];
}
