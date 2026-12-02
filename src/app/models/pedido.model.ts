export interface PedidoProveedor {
  idPedido: string;
  fecha: string;
  idProv: string;
  idUsu: string;
  estado: string; // "Pendiente" | "Recibido" | "Cancelado"
  observacion: string | null;
}

export interface DetallePedido {
  idPedDet: string;
  idPedido: string;
  idProd: string;
  cantidad: number;
  precioCompra: number;
}

// Respuesta de GET/POST /api/pedidos
export interface PedidoResponse {
  pedido: PedidoProveedor;
  items: DetallePedido[];
  total: number;
}

export interface ItemPedidoRequest {
  idProd: string;
  cantidad: number;
  precioCompra: number;
}

export interface PedidoRequest {
  idProv: string;
  observacion: string | null;
  items: ItemPedidoRequest[];
}
