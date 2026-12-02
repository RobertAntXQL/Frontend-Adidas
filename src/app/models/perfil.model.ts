import { Usuario } from './auth.model';
export interface Perfil extends Usuario {
  dni: string;
  fechaNacimiento: string | null;
  numeroCelu: string | null;
  direccion: string | null;
}
export interface PerfilRequest {
  nombre: string;
  apellido: string;
  fechaNacimiento: string | null;
  numeroCelu: string | null;
  direccion: string | null;
}
export interface CambioPasswordRequest {
  passwordActual: string;
  passwordNueva: string;
}
