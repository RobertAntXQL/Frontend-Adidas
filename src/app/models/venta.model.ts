export interface Venta {
  idVenta: string;
  fecha: string;
  idCli: string | null;
  idUsu: string;
  direccionEntrega: string | null;
  distritoEntrega: string | null;
  referenciaEntrega: string | null;
  formaPago: string;
  estadoPedido: string;
}

export interface DetalleVenta {
  idDetalle: string;
  idVenta: string;
  idProd: string;
  cantidad: number;
  precioUnitario: number;
}

// Respuesta de GET/POST /api/ventas
export interface VentaResponse {
  venta: Venta;
  items: DetalleVenta[];
  total: number;
}

export interface ItemVentaRequest {
  idProd: string;
  cantidad: number;
}

export interface VentaRequest {
  idCli: string | null;
  idAlma: string;
  direccionEntrega: string | null;
  distritoEntrega: string | null;
  referenciaEntrega: string | null;
  formaPago: string;
  items: ItemVentaRequest[];
}
