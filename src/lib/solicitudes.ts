import "server-only";
import { ErrorDeCaptura } from "@/lib/formulario";
import { direccionDeProduccion, direccionDeRastreo } from "@/lib/paneles";

/* ============================================================================
   Lo único que el panel madre contesta en otros paneles

   1. Cambios de orden de compra de Producción: Marisol pide cambiar la OC de
      un pedido con un motivo breve; aquí se autoriza o no
      (`POST /api/solicitudes/[id]` de Producción).
   2. Rutas de Rastreo: Samuel ya no publica, manda la ruta a autorizar (a más
      tardar el día anterior); aquí se autoriza —y se publica al chofer— o no
      (`POST /api/rutas/[id]/autorizacion` de Rastreo).

   Cada respuesta va con la misma clave del resumen de ese panel
   (`RESUMEN_SECRETO_PRODUCCION`, `RESUMEN_SECRETO_RASTREO`). El otro panel
   decide y guarda, y revisa que nadie conteste lo suyo; aquí no se guarda nada.

   Contestan las cuentas con "Autoriza cambios" (de inicio, Meche) y el dueño.
   ========================================================================== */

export type AccionOC = "autorizar" | "rechazar" | "deshacer";
export type AccionRuta = "autorizar" | "rechazar";

type CuentaQueContesta = { nombre: string; usuario: string; autorizaCambiosOC: boolean; esDueno: boolean };

const ESPERA_MS = 9_000;

/** Meche (o quien tenga "Autoriza cambios") y el dueño. */
export function puedeAutorizar(cuenta: { autorizaCambiosOC: boolean; esDueno: boolean }): boolean {
  return cuenta.autorizaCambiosOC || cuenta.esDueno;
}

/** Manda la respuesta al panel y regresa su mensaje, o el error dicho en palabras. */
async function mandar(datos: {
  panel: string;
  url: string;
  variable: string;
  cuerpo: Record<string, unknown>;
}): Promise<string> {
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
  const cuerpo = (await respuesta.json().catch(() => null)) as { mensaje?: string; error?: string } | null;
  if (respuesta.ok && cuerpo?.mensaje) return cuerpo.mensaje;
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
  return mandar({
    panel: "Producción",
    url: `${direccionDeProduccion()}/api/solicitudes/${encodeURIComponent(datos.id)}`,
    variable: "RESUMEN_SECRETO_PRODUCCION",
    cuerpo: {
      accion: datos.accion,
      nota: datos.nota?.trim().slice(0, 120) || null,
      quien: { nombre: datos.cuenta.nombre, usuario: datos.cuenta.usuario },
    },
  });
}

export async function contestarRuta(datos: {
  id: string;
  accion: AccionRuta;
  nota?: string | null;
  cuenta: CuentaQueContesta;
}): Promise<string> {
  revisar(datos.cuenta, datos.id);
  return mandar({
    panel: "Rastreo",
    url: `${direccionDeRastreo()}/api/rutas/${encodeURIComponent(datos.id)}/autorizacion`,
    variable: "RESUMEN_SECRETO_RASTREO",
    cuerpo: {
      accion: datos.accion,
      nota: datos.nota?.trim().slice(0, 200) || null,
      quien: { nombre: datos.cuenta.nombre, usuario: datos.cuenta.usuario },
    },
  });
}
