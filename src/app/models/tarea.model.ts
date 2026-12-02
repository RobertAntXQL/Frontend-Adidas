export type EstadoTarea = 'Pendiente' | 'En progreso' | 'Completada';
export interface Tarea {
  idTarea: string;
  titulo: string;
  descripcion: string | null;
  estado: EstadoTarea;
  fecha: string;
  idUsuario: string;
}
export interface TareaRequest {
  titulo: string;
  descripcion: string | null;
  idUsuario: string;
}
