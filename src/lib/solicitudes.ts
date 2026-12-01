import "server-only";
import { ErrorDeCaptura } from "@/lib/formulario";
import { direccionDeProduccion } from "@/lib/paneles";

/* ============================================================================
   Cambios de orden de compra: lo único que el panel madre contesta

   En Producción, Marisol pide cambiar la orden de compra de un pedido con un
   motivo breve. Aquí Meche lo ve arriba, en "Lo que hay que ver", y lo
   autoriza o no (con una nota opcional). La respuesta se le manda a
   Producción a `/api/solicitudes/[id]` con la misma clave del resumen
   (`RESUMEN_SECRETO_PRODUCCION`); Producción revisa que nadie conteste la
   suya y cambia la OC. El panel madre no guarda nada de esto.

   Solo contestan las cuentas con "Autoriza cambios de OC" (de inicio, Meche).
   ========================================================================== */

export type AccionOC = "autorizar" | "rechazar" | "deshacer";

const ESPERA_MS = 9_000;

export async function contestarCambioOC(datos: {
  id: string;
  accion: AccionOC;
  nota?: string | null;
  cuenta: { nombre: string; usuario: string; autorizaCambiosOC: boolean };
}): Promise<string> {
  if (!datos.cuenta.autorizaCambiosOC) {
    throw new ErrorDeCaptura("Tu cuenta no autoriza cambios de orden de compra. Pídeselo al dueño en Cuentas.");
  }
  if (!/^[a-z0-9]{10,40}$/i.test(datos.id)) throw new ErrorDeCaptura("No se encontró esa solicitud.");
  const secreto = process.env.RESUMEN_SECRETO_PRODUCCION ?? "";
  if (secreto.length < 16) throw new ErrorDeCaptura("Falta conectar Producción (RESUMEN_SECRETO_PRODUCCION).");

  let respuesta: Response;
  try {
    respuesta = await fetch(`${direccionDeProduccion()}/api/solicitudes/${encodeURIComponent(datos.id)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${secreto}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        accion: datos.accion,
        nota: datos.nota?.trim().slice(0, 120) || null,
        quien: { nombre: datos.cuenta.nombre, usuario: datos.cuenta.usuario },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(ESPERA_MS),
    });
  } catch (error) {
    const seAcabo = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new ErrorDeCaptura(seAcabo ? "Producción no contestó a tiempo. Intenta otra vez." : "No se pudo llegar a Producción. Intenta otra vez.");
  }
  const cuerpo = (await respuesta.json().catch(() => null)) as { mensaje?: string; error?: string } | null;
  if (respuesta.ok && cuerpo?.mensaje) return cuerpo.mensaje;
  if (respuesta.status === 401) throw new ErrorDeCaptura("La clave de Producción no coincide (RESUMEN_SECRETO_PRODUCCION).");
  if (respuesta.status === 404 && !cuerpo) throw new ErrorDeCaptura("Producción todavía no tiene esta función (falta publicar su versión nueva).");
  throw new ErrorDeCaptura(cuerpo?.error ?? `Producción contestó con un error (${respuesta.status}).`);
}
