import React, { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../hooks/usuarioFijo";
import "../styles/gestionesStyle.css";
import {
  provisionCompanyAdmin,
  type ProvisionCompanyAdminInput,
} from "../services/companyAdminProvisioning";

type EmpresaAdmin = {
  id: string;
  nombre: string;
  logo: string | null;
  ubicacion: string | null;
  telefono?: string | null;
  bloqueada: boolean;
  motivo_bloqueo: string | null;
  bloqueada_en: string | null;
};

const camposEmpresa = "id,nombre,logo,ubicacion,telefono,bloqueada,motivo_bloqueo,bloqueada_en";

const GestionEmpresas: React.FC = () => {
  const [empresas, setEmpresas] = useState<EmpresaAdmin[]>([]);
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState(true);
  const [guardandoId, setGuardandoId] = useState<string | null>(null);
  const [creandoEmpresa, setCreandoEmpresa] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const claveAltaRef = useRef<{ payload: string; key: string } | null>(null);

  const cargarEmpresas = useCallback(async () => {
    setCargando(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("Empresas")
      .select(camposEmpresa)
      .order("nombre");

    if (queryError) {
      setError(`No se pudieron cargar las empresas: ${queryError.message}`);
    } else {
      setEmpresas((data ?? []) as EmpresaAdmin[]);
      setMotivos(Object.fromEntries((data ?? []).map((empresa) => [empresa.id, empresa.motivo_bloqueo ?? ""])));
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarEmpresas();
  }, [cargarEmpresas]);

  const guardarDatos = async (empresa: EmpresaAdmin, formData: FormData) => {
    setGuardandoId(empresa.id);
    setMensaje("");
    setError("");

    const cambios = {
      nombre: String(formData.get("nombre") ?? "").trim(),
      logo: String(formData.get("logo") ?? "").trim() || null,
      ubicacion: String(formData.get("ubicacion") ?? "").trim() || null,
      ...(empresa.telefono !== undefined
        ? { telefono: String(formData.get("telefono") ?? "").trim() || null }
        : {}),
    };

    if (!cambios.nombre) {
      setError("El nombre de la empresa es obligatorio.");
      setGuardandoId(null);
      return;
    }

    const { data: actualizada, error: updateError } = await supabase
      .from("Empresas")
      .update(cambios)
      .eq("id", empresa.id)
      .select("id")
      .maybeSingle();

    if (updateError || !actualizada) {
      setError(`No se pudieron guardar los datos de ${empresa.nombre}: ${updateError?.message ?? "Operación no autorizada o empresa inexistente."}`);
    } else {
      setMensaje(`Datos de ${cambios.nombre} guardados.`);
      await cargarEmpresas();
    }
    setGuardandoId(null);
  };

  const cambiarBloqueo = async (empresa: EmpresaAdmin) => {
    const motivo = (motivos[empresa.id] ?? "").trim();
    if (!empresa.bloqueada && !motivo) {
      setError(`Indica un motivo antes de bloquear ${empresa.nombre}.`);
      return;
    }

    const nuevaAccion = empresa.bloqueada ? "desbloquear" : "bloquear";
    if (!window.confirm(`¿Quieres ${nuevaAccion} ${empresa.nombre}?`)) return;

    setGuardandoId(empresa.id);
    setMensaje("");
    setError("");
    const { data: actualizada, error: updateError } = await supabase
      .from("Empresas")
      .update(empresa.bloqueada
        ? { bloqueada: false }
        : { bloqueada: true, motivo_bloqueo: motivo })
      .eq("id", empresa.id)
      .select("id")
      .maybeSingle();

    if (updateError || !actualizada) {
      setError(`No se pudo ${nuevaAccion} ${empresa.nombre}: ${updateError?.message ?? "Operación no autorizada o empresa inexistente."}`);
    } else {
      setMensaje(`${empresa.nombre} se ha ${empresa.bloqueada ? "desbloqueado" : "bloqueado"}. El bloqueo se aplica en la base de datos; las sesiones abiertas perderán acceso al consultar de nuevo.`);
      await cargarEmpresas();
    }
    setGuardandoId(null);
  };

  const crearEmpresaAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const input: ProvisionCompanyAdminInput = {
      companyName: String(formData.get("nuevaEmpresaNombre") ?? "").trim(),
      companyLocation: String(formData.get("nuevaEmpresaUbicacion") ?? "").trim() || null,
      companyLogo: String(formData.get("nuevaEmpresaLogo") ?? "").trim() || null,
      adminEmail: String(formData.get("nuevoAdminEmail") ?? "").trim().toLowerCase(),
    };

    setMensaje("");
    setError("");
    if (!input.companyName || !input.adminEmail) {
      setError("Indica el nombre de la empresa y el correo del ADMIN.");
      return;
    }

    const payloadKey = JSON.stringify(input);
    let idempotency = claveAltaRef.current;
    if (!idempotency || idempotency.payload !== payloadKey) {
      idempotency = { payload: payloadKey, key: crypto.randomUUID() };
      claveAltaRef.current = idempotency;
    }

    setCreandoEmpresa(true);
    try {
      const result = await provisionCompanyAdmin(input, idempotency.key);
      claveAltaRef.current = null;
      form.reset();
      setMensaje(
        result.inviteSent
          ? `Empresa creada y ADMIN registrado. Se ha enviado una invitación a ${input.adminEmail}.`
          : `Empresa creada y ADMIN registrado. Si el correo ya se envió en un intento anterior, no se ha vuelto a enviar.`
      );
      await cargarEmpresas();
    } catch (provisionError) {
      const code = provisionError instanceof Error ? provisionError.message : "";
      const mensajesError: Record<string, string> = {
        superadmin_required: "Tu cuenta no tiene permisos para crear empresas.",
        valid_admin_email_required: "Introduce un correo válido para el ADMIN.",
        company_name_required_max_120: "El nombre de empresa es obligatorio y admite hasta 120 caracteres.",
        company_field_too_long_or_invalid: "Revisa la ubicación y el logo; uno de los campos no es válido.",
        planner_profile_already_exists: "Ese correo ya tiene un perfil en Planner. Usa otro correo para el ADMIN inicial.",
        invite_redirect_not_configured: "La dirección actual de Planner no está autorizada para invitaciones. Añade su URL /update-password en Auth y en la lista del secreto de la función.",
        invite_rate_limited: "Se ha alcanzado el límite de envío de invitaciones. Inténtalo más tarde.",
        invite_failed: "No se pudo enviar la invitación. No se ha completado el alta; puedes reintentar.",
        invite_resend_failed: "No se pudo reenviar la invitación a esa cuenta.",
        auth_lookup_failed: "No se pudo consultar Supabase Auth. Revisa los registros de la función de altas.",
        auth_lookup_limit: "La búsqueda de cuentas Auth superó el límite. Revisa los registros de la función de altas.",
        planner_profile_lookup_failed: "No se pudo consultar el perfil en Planner. Revisa que el SQL de BAQ-224 esté aplicado en este proyecto.",
        provision_request_lookup_failed: "No se pudo consultar la solicitud de alta. Revisa la migración BAQ-224 y los registros de la función.",
        provision_request_create_failed: "No se pudo registrar la solicitud de alta. Revisa la migración BAQ-224 y los registros de la función.",
        provision_request_retry_reset_failed: "No se pudo preparar el reintento. Revisa los registros de la función de altas.",
        provision_request_auth_link_failed: "No se pudo vincular la cuenta Auth a la solicitud. Revisa los registros de la función de altas.",
        auth_user_unavailable: "Supabase Auth no devolvió una cuenta para la invitación. Revisa los registros de la función.",
        company_admin_transaction_failed_retry_same_key: "No se pudo completar el alta. Puedes reintentar con los mismos datos.",
        auth_compensation_pending_retry_same_key: "El alta necesita reintentarse con los mismos datos para completar la recuperación.",
        idempotency_key_payload_mismatch: "La solicitud cambió durante el reintento. Vuelve a enviar el formulario.",
        auth_missing_credentials: "La función no recibió el token de sesión. Revisa que sigas conectado y vuelve a entrar en Planner.",
        auth_wrong_credential: "La función recibió una clave de API en lugar del JWT de usuario. Revisa la sesión de Planner y la configuración de Auth.",
        auth_invalid_jwt: "Supabase recibió el token de Planner, pero no lo pudo validar. Comprueba que la sesión y la función pertenecen al mismo proyecto.",
        auth_unauthorized: "Supabase ha rechazado la sesión (401). En los logs de la función busca el código de autorización para localizar la causa.",
        authenticated_user_required: "Supabase Auth no pudo validar la sesión actual. Cierra sesión, vuelve a entrar y reintenta.",
        server_configuration_missing: "Al backend le falta configuración. Revisa las variables del archivo .env.",
        origin_not_allowed: "El dominio actual no está permitido por el backend. Revisa PLANNER_ALLOWED_ORIGINS en .env.",
        superadmin_lookup_failed: "No se pudo comprobar el perfil SUPERADMIN en Planner.",
        invalid_service_response: "El servicio respondió con un resultado inesperado. Puedes reintentar con los mismos datos.",
        function_not_deployed: "El servicio seguro de altas todavía no está publicado en Supabase. Hay que desplegarlo una vez; después podrás dar de alta empresas desde Planner.",
        service_unavailable: "No se pudo conectar con el servicio de altas. Comprueba que la función está desplegada en el mismo proyecto que Planner y revisa sus registros.",
      };
      setError(
        mensajesError[code]
          ?? (/^provision_internal_error_[a-z_]+$/u.test(code)
            ? `El backend falló durante «${code.slice("provision_internal_error_".length)}». La etapa concreta aparece en este mensaje.`
            : (/^[a-z][a-z0-9_]{0,60}$/iu.test(code)
              ? `El servicio de altas devolvió el error «${code}». Revisa los registros de provision-company-admin en Supabase.`
              : "No se pudo conectar con el servicio de altas. Comprueba que la función está desplegada en el mismo proyecto que Planner y revisa sus registros."))
      );
    } finally {
      setCreandoEmpresa(false);
    }
  };

  return (
    <main className="gestion-empresas-page">
      <header className="gestion-empresas-heading">
        <div>
          <p className="gestion-empresas-eyebrow">ADMINISTRACIÓN DE PLATAFORMA</p>
          <h2>Empresas</h2>
          <p>Edita los datos y administra el acceso operativo de cada organización.</p>
        </div>
        <button className="gestion-empresas-refresh" type="button" onClick={() => void cargarEmpresas()} disabled={cargando}>
          Actualizar
        </button>
      </header>

      {mensaje && <p className="gestion-empresas-message" role="status">{mensaje}</p>}
      {error && <p className="gestion-empresas-error" role="alert">{error}</p>}
      <section className="gestion-empresa-create" aria-labelledby="gestion-empresa-create-title">
        <div className="gestion-empresa-create-intro">
          <div>
            <p className="gestion-empresas-eyebrow">NUEVA ORGANIZACIÓN</p>
            <h3 id="gestion-empresa-create-title">Crear empresa y ADMIN</h3>
            <p>El administrador recibirá un correo para activar su acceso a Planner.</p>
          </div>
          <span className="gestion-empresa-create-badge">Solo SUPERADMIN</span>
        </div>
        <form className="gestion-empresa-create-form" onSubmit={(event) => void crearEmpresaAdmin(event)}>
          <label>
            Nombre de la empresa
            <input name="nuevaEmpresaNombre" required maxLength={120} autoComplete="organization" />
          </label>
          <label>
            Correo del ADMIN inicial
            <input name="nuevoAdminEmail" type="email" required maxLength={254} autoComplete="email" />
          </label>
          <label>
            Ubicación <span>(opcional)</span>
            <input name="nuevaEmpresaUbicacion" maxLength={160} autoComplete="address-level2" />
          </label>
          <label>
            Logo <span>(opcional, URL)</span>
            <input name="nuevaEmpresaLogo" type="url" maxLength={200} />
          </label>
          <div className="gestion-empresa-create-footer">
            <p>No se solicita ni se guarda una contraseña. La activación se completa desde el enlace del correo.</p>
            <button type="submit" disabled={creandoEmpresa}>
              {creandoEmpresa ? "Creando empresa…" : "Crear empresa y enviar invitación"}
            </button>
          </div>
        </form>
      </section>
      {cargando ? (
        <p role="status">Cargando empresas…</p>
      ) : empresas.length === 0 ? (
        <p>No hay empresas registradas.</p>
      ) : (
        <section className="gestion-empresas-list" aria-label="Empresas registradas">
          {empresas.map((empresa) => (
            <article className={`gestion-empresa-card${empresa.bloqueada ? " is-blocked" : ""}`} key={empresa.id}>
              <div className="gestion-empresa-card-heading">
                <div>
                  <span className={`gestion-empresa-status${empresa.bloqueada ? " is-blocked" : ""}`}>
                    <span aria-hidden="true" />
                    {empresa.bloqueada ? "Bloqueada" : "Activa"}
                  </span>
                  <h3>{empresa.nombre}</h3>
                </div>
                {empresa.bloqueada_en && (
                  <time dateTime={empresa.bloqueada_en}>
                    Último cambio: {new Date(empresa.bloqueada_en).toLocaleString("es-ES")}
                  </time>
                )}
              </div>

              <form
                className="gestion-empresa-fields"
                action={(formData) => void guardarDatos(empresa, formData)}
              >
                <label>
                  Nombre
                  <input name="nombre" defaultValue={empresa.nombre} required maxLength={120} />
                </label>
                <label>
                  Ubicación
                  <input name="ubicacion" defaultValue={empresa.ubicacion ?? ""} maxLength={160} />
                </label>
                <label>
                  Logo
                  <input name="logo" defaultValue={empresa.logo ?? ""} maxLength={200} />
                </label>
                {empresa.telefono !== undefined && (
                  <label>
                    Teléfono
                    <input name="telefono" type="tel" defaultValue={empresa.telefono ?? ""} maxLength={40} />
                  </label>
                )}
                <button className="gestion-empresa-save" type="submit" disabled={guardandoId === empresa.id}>
                  {guardandoId === empresa.id ? "Guardando…" : "Guardar datos"}
                </button>
              </form>

              <div className="gestion-empresa-block-control">
                {empresa.bloqueada ? (
                  <div className="gestion-empresa-blocked-info">
                    <div>
                      <strong>Motivo del bloqueo</strong>
                      <p>{empresa.motivo_bloqueo || "Sin motivo registrado"}</p>
                    </div>
                    <button
                      className="gestion-empresa-unblock"
                      type="button"
                      onClick={() => void cambiarBloqueo(empresa)}
                      disabled={guardandoId === empresa.id}
                    >
                      {guardandoId === empresa.id ? "Actualizando…" : "Desbloquear empresa"}
                    </button>
                  </div>
                ) : (
                  <>
                    <label>
                      Motivo del bloqueo
                      <textarea
                        value={motivos[empresa.id] ?? ""}
                        onChange={(event) => setMotivos((actual) => ({ ...actual, [empresa.id]: event.target.value }))}
                        rows={2}
                        maxLength={500}
                        placeholder="Describe por qué se bloquea el acceso"
                      />
                    </label>
                    <button
                      className="gestion-empresa-block"
                      type="button"
                      onClick={() => void cambiarBloqueo(empresa)}
                      disabled={guardandoId === empresa.id}
                    >
                      {guardandoId === empresa.id ? "Actualizando…" : "Bloquear empresa"}
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
};

export default GestionEmpresas;
