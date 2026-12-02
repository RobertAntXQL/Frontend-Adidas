export interface Usuario {
  idUsu: string;
  username: string;
  idTrab: string;
  nombre: string;
  apellido: string;
  rol: string;
  autoridad: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  tipo: string;
  usuario: Usuario;
}
