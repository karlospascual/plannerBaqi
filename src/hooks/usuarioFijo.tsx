import { supabase } from "../../utils/supabase/client";
import type { datosUsuario } from "./datosFormulario";

let usuarioFijo: datosUsuario;
localStorage.removeItem("usuarioFijo");

export { supabase };

export function setUsuarioFijo(user: datosUsuario) {
  // Construir una copia con el perfil permitido evita retener campos heredados
  // si algún llamador entrega todavía un objeto antiguo con credenciales.
  usuarioFijo = {
    id: user.id,
    email: user.email,
    rol: user.rol,
    empresa_id: user.empresa_id,
    permisos: [...(user.permisos ?? [])],
  };
}

export function getUsuarioFijo() {
  return usuarioFijo;
}

export function clearUsuarioFijo() {
  usuarioFijo = undefined!;
}

export async function loadAuthenticatedUser(): Promise<datosUsuario | null> {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session?.user.email) return null;

  const { data, error } = await supabase
    .from("Usuarios")
    .select("id,email,rol,empresa_id,permisos")
    .eq("email", session.user.email)
    .maybeSingle();

  if (error || !data) return null;
  const user: datosUsuario = {
    ...data,
    permisos: Array.isArray(data.permisos) ? data.permisos : [],
  };

  const { data: empresasActivas, error: empresasError } = await supabase
    .from("Empresas")
    .select("id,bloqueada")
    .eq("bloqueada", false);

  if (empresasError) return null;
  const empresasDisponibles = empresasActivas ?? [];

  if (user.rol !== "SUPERADMIN") {
    const empresasPermitidas = (user.permisos ?? []).length
      ? empresasDisponibles.filter((empresa) => user.permisos.includes(empresa.id))
      : [];
    if (empresasPermitidas.length === 0) {
      sessionStorage.setItem("planner.empresa-bloqueada", "true");
      await supabase.auth.signOut({ scope: "local" });
      return null;
    }
    const empresaActual = empresasPermitidas.find((empresa) => empresa.id === user.empresa_id)
      ?? empresasPermitidas[0];
    user.empresa_id = empresaActual.id;
  } else {
    const empresaActual = empresasDisponibles.find((empresa) => empresa.id === user.empresa_id)
      ?? empresasDisponibles[0];
    user.empresa_id = empresaActual?.id ?? "";
  }

  setUsuarioFijo(user);
  return user;
}
