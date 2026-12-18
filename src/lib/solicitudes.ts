import "server-only";
import { ErrorDeCaptura } from "@/lib/formulario";
import { direccionDeEspecialistas, direccionDeProduccion, direccionDeRastreo } from "@/lib/paneles";

/* ============================================================================
   Lo único que el panel madre contesta en otros paneles

   1. Cambios de orden de compra de Producción: Marisol pide cambiar la OC de
      un pedido con un motivo breve; aquí se autoriza o no
      (`POST /api/solicitudes/[id]` de Producción).
   2. Rutas de Rastreo: Samuel ya no publica, manda la ruta a autorizar (a más
      tardar el día anterior); aquí se autoriza —y se publica al chofer— o no
      (`POST /api/rutas/[id]/autorizacion` de Rastreo).
   3. Especialistas de la web (Pedidos): quien se registra en franjalc.com no
      pide hasta que aquí se aprueba. También se le quita el acceso o se le da
      una contraseña temporal (función `especialistas-madre` de Pedidos).

   Cada respuesta va con la misma clave del resumen de ese panel
   (`RESUMEN_SECRETO_PRODUCCION`, `RESUMEN_SECRETO_RASTREO`,
   `RESUMEN_SECRETO_PEDIDOS`). El otro panel decide y guarda, y revisa que
   nadie conteste lo suyo; aquí no se guarda nada.

   Contestan las cuentas con "Autoriza cambios" (de inicio, Meche) y el dueño.
   ========================================================================== */

export type AccionOC = "autorizar" | "rechazar" | "deshacer";
export type AccionRuta = "autorizar" | "rechazar";
/** Aprobar o no a quien se registró, o quitarle el acceso a quien ya pedía. */
export type DecisionEspecialista = "aprobar" | "rechazar" | "retirar";

type CuentaQueContesta = { nombre: string; usuario: string; autorizaCambiosOC: boolean; esDueno: boolean };

const ESPERA_MS = 9_000;

/** Meche (o quien tenga "Autoriza cambios") y el dueño. */
export function puedeAutorizar(cuenta: { autorizaCambiosOC: boolean; esDueno: boolean }): boolean {
  return cuenta.autorizaCambiosOC || cuenta.esDueno;
}

/** Manda la respuesta al panel y regresa lo que contestó (con su mensaje), o el error dicho en palabras. */
async function mandar<T extends Record<string, unknown> = Record<string, never>>(datos: {
  panel: string;
  url: string;
  variable: string;
  cuerpo: Record<string, unknown>;
}): Promise<Partial<T> & { mensaje: string }> {
  const secreto = process.env[datos.variable] ?? "";
  if (secreto.length < 16) throw new ErrorDeCaptura(`Falta conectar ${datos.panel} (${datos.variable}).`);
  let respuesta: Response;
  try {
    respuesta = await fetch(datos.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${secreto}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(datos.cuerpo),
      cache: "no-store",
      signal: AbortSignal.timeout(ESPERA_MS),
    });
  } catch (error) {
    const seAcabo = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new ErrorDeCaptura(seAcabo ? `${datos.panel} no contestó a tiempo. Intenta otra vez.` : `No se pudo llegar a ${datos.panel}. Intenta otra vez.`);
  }
  const cuerpo = (await respuesta.json().catch(() => null)) as (Partial<T> & { mensaje?: string; error?: string }) | null;
  if (respuesta.ok && cuerpo?.mensaje) return { ...cuerpo, mensaje: cuerpo.mensaje };
  if (respuesta.status === 401) throw new ErrorDeCaptura(`La clave de ${datos.panel} no coincide (${datos.variable}).`);
  if (respuesta.status === 404 && !cuerpo) throw new ErrorDeCaptura(`${datos.panel} todavía no tiene esta función (falta publicar su versión nueva).`);
  throw new ErrorDeCaptura(cuerpo?.error ?? `${datos.panel} contestó con un error (${respuesta.status}).`);
}

function revisar(cuenta: CuentaQueContesta, id: string) {
  if (!puedeAutorizar(cuenta)) {
    throw new ErrorDeCaptura("Tu cuenta no autoriza cambios. Pídeselo al dueño en Cuentas.");
  }
  if (!/^[a-z0-9]{10,40}$/i.test(id)) throw new ErrorDeCaptura("No se encontró esa solicitud.");
}

export async function contestarCambioOC(datos: {
  id: string;
  accion: AccionOC;
  nota?: string | null;
  cuenta: CuentaQueContesta;
}): Promise<string> {
  revisar(datos.cuenta, datos.id);
  const { mensaje } = await mandar({
    panel: "Producción",
    url: `${direccionDeProduccion()}/api/solicitudes/${encodeURIComponent(datos.id)}`,
    variable: "RESUMEN_SECRETO_PRODUCCION",
    cuerpo: {
      accion: datos.accion,
      nota: datos.nota?.trim().slice(0, 120) || null,
      quien: { nombre: datos.cuenta.nombre, usuario: datos.cuenta.usuario },
    },
  });
  return mensaje;
}

export async function contestarRuta(datos: {
  id: string;
  accion: AccionRuta;
  nota?: string | null;
  cuenta: CuentaQueContesta;
}): Promise<string> {
  revisar(datos.cuenta, datos.id);
  const { mensaje } = await mandar({
    panel: "Rastreo",
    url: `${direccionDeRastreo()}/api/rutas/${encodeURIComponent(datos.id)}/autorizacion`,
    variable: "RESUMEN_SECRETO_RASTREO",
    cuerpo: {
      accion: datos.accion,
      nota: datos.nota?.trim().slice(0, 200) || null,
      quien: { nombre: datos.cuenta.nombre, usuario: datos.cuenta.usuario },
    },
  });
  return mensaje;
}

/* ── Especialistas de la web ────────────────────────────────────────────── */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function revisarEspecialista(cuenta: CuentaQueContesta, id: string) {
  if (!puedeAutorizar(cuenta)) {
    throw new ErrorDeCaptura("Tu cuenta no autoriza cambios. Pídeselo al dueño en Cuentas.");
  }
  if (!UUID.test(id)) throw new ErrorDeCaptura("No se encontró ese registro.");
}

/**
 * Aprobar o no a quien se registró en la web, o quitarle el acceso. La nota de
 * "no aprobar" y de "quitar acceso" la ve la persona en la web; la de aprobar
 * no se manda.
 */
export async function contestarEspecialista(datos: {
  id: string;
  decision: DecisionEspecialista;
  nota?: string | null;
  cuenta: CuentaQueContesta;
}): Promise<string> {
  revisarEspecialista(datos.cuenta, datos.id);
  if (!["aprobar", "rechazar", "retirar"].includes(datos.decision)) throw new ErrorDeCaptura("No se entendió la respuesta.");
  const { mensaje } = await mandar({
    panel: "Pedidos",
    url: direccionDeEspecialistas(),
    variable: "RESUMEN_SECRETO_PEDIDOS",
    cuerpo: {
      accion: "contestar",
      id: datos.id,
      decision: datos.decision,
      nota: datos.decision === "aprobar" ? null : datos.nota?.replace(/\s+/g, " ").trim().slice(0, 200) || null,
      quien: { nombre: datos.cuenta.nombre, usuario: datos.cuenta.usuario },
    },
  });
  return mensaje;
}

/**
 * Una contraseña nueva para quien olvidó la suya. Pedidos la inventa, cierra
 * sus sesiones abiertas y la regresa UNA vez: se enseña en pantalla para
 * dársela por WhatsApp. Aquí no se guarda ni se escribe en ningún registro.
 */
export async function darClaveTemporal(datos: { id: string; cuenta: CuentaQueContesta }): Promise<{ mensaje: string; clave: string }> {
  revisarEspecialista(datos.cuenta, datos.id);
  const respuesta = await mandar<{ clave: string }>({
    panel: "Pedidos",
    url: direccionDeEspecialistas(),
    variable: "RESUMEN_SECRETO_PEDIDOS",
    cuerpo: {
      accion: "clave-temporal",
      id: datos.id,
      quien: { nombre: datos.cuenta.nombre, usuario: datos.cuenta.usuario },
    },
  });
  if (typeof respuesta.clave !== "string" || respuesta.clave.length < 8) {
    throw new ErrorDeCaptura("Pedidos no regresó la contraseña. Intenta otra vez.");
  }
  return { mensaje: respuesta.mensaje, clave: respuesta.clave };
}
