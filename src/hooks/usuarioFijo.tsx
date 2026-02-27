import { supabase } from "../../utils/supabase/client";
import type { datosUsuario } from "./datosFormulario";

let usuarioFijo: datosUsuario;

const storedUser = localStorage.getItem("usuarioFijo");
if (storedUser) {
  usuarioFijo = JSON.parse(storedUser);
}

export { supabase };

export function setUsuarioFijo(user: datosUsuario) {
  usuarioFijo = user;
  localStorage.setItem("usuarioFijo", JSON.stringify(user)); 
}

export function getUsuarioFijo() {
  return usuarioFijo;
}

export function clearUsuarioFijo() {
  usuarioFijo = undefined as any;
  localStorage.removeItem("usuarioFijo"); 
}
