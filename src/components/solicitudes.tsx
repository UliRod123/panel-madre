import type { ReactNode } from "react";
import type { RutaPorAutorizar, SolicitudOC } from "@/lib/paneles";
import { claveHoy, fechaLarga, hora } from "@/lib/fechas";
import { contestarCambioOCAccion, contestarRutaAccion } from "@/server/solicitudes";
import { BotonEnviar } from "@/components/interacciones";
import { IconoCamion, IconoEquis, IconoEscudo, IconoFlecha, IconoPalomita } from "@/components/iconos";

/* ============================================================================
   Por autorizar: un renglón por cosa, con sus botones ahí mismo

   - Cambios de orden de compra de Producción (Marisol pide, Meche autoriza).
   - Rutas de Rastreo que mandó Samuel (al autorizarlas se publican al chofer).

   Lo que se ve es lo justo para decidir: quién, qué y por qué en una línea.
   "No autorizar" abre una notita opcional que le llega a quien lo pidió. Lo
   que se contestó hace unos minutos (OC) sigue a la vista con "Deshacer".
   ========================================================================== */

function haceCuanto(iso: string, ahora: number): string {
  const minutos = Math.max(0, Math.round((ahora - new Date(iso).getTime()) / 60_000));
  if (minutos < 1) return "hace un momento";
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  return horas < 24 ? `hace ${horas} h` : `desde el ${new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}`;
}

/** "mañana", "hoy" o "el jueves 4 de diciembre". */
function cuando(clave: string): string {
  const hoy = claveHoy();
  const manana = new Date(`${hoy}T00:00:00.000Z`);
  manana.setUTCDate(manana.getUTCDate() + 1);
  if (clave === hoy) return "hoy";
  if (clave === manana.toISOString().slice(0, 10)) return "mañana";
  return `el ${fechaLarga(clave).replace(",", "")}`;
}

const primerNombre = (nombre: string | null) => nombre?.split(/\s+/)[0] ?? "Alguien";

/** El renglón: icono, qué es (dos líneas), de qué panel y los botones. */
function Renglon({
  icono,
  titulo,
  detalle,
  panel,
  acciones,
  tono = "aviso",
}: {
  icono: ReactNode;
  titulo: ReactNode;
  detalle: ReactNode;
  panel: string;
  acciones: ReactNode;
  tono?: "aviso" | "bien" | "mal";
}) {
  const fondo = tono === "aviso" ? "bg-amber-50/70" : tono === "bien" ? "bg-emerald-50/70" : "bg-rose-50/70";
  return (
    <li className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5 ${fondo}`}>
      <span className="flex size-8 flex-none items-center justify-center rounded-lg bg-white/80 text-amber-800 ring-1 ring-amber-200" aria-hidden>
        {icono}
      </span>
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-sm leading-snug font-semibold text-slate-900">{titulo}</p>
        <p className="truncate text-xs text-slate-600">{detalle}</p>
      </div>
      <span className="hidden flex-none text-xs font-bold text-slate-500 sm:inline">{panel}</span>
      <div className="flex flex-none flex-wrap items-center gap-2">{acciones}</div>
    </li>
  );
}

/** "No autorizar": un botón que abre la notita opcional y el botón de confirmar. */
function NoAutorizar({ accion, campo, id, para }: { accion: (datos: FormData) => Promise<void>; campo: string; id: string; para: string }) {
  return (
    <details className="no-autorizar relative">
      <summary className="capsula capsula-sm capsula-normal list-none text-rose-700 [&::-webkit-details-marker]:hidden">No autorizar</summary>
      <form
        action={accion}
        className="absolute top-full right-0 z-30 mt-2 w-[min(20rem,calc(100vw-2.5rem))] space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-[0_18px_40px_-20px_rgb(11_30_49/0.5)]"
      >
        <input type="hidden" name={campo} value={id} />
        <input type="hidden" name="accion" value="rechazar" />
        <label className="block text-xs font-bold text-slate-700" htmlFor={`nota-${id}`}>
          ¿Por qué no? <span className="font-normal text-slate-500">(opcional, le llega a {para})</span>
        </label>
        <input id={`nota-${id}`} name="nota" className="campo" maxLength={160} placeholder="Escríbelo en pocas palabras" />
        <BotonEnviar className="capsula capsula-sm capsula-peligro w-full" icono={<IconoEquis tam={13} />} textoGuardando="Guardando…">
          No autorizar
        </BotonEnviar>
      </form>
    </details>
  );
}

function Autorizar({ accion, campo, id, texto = "Autorizar" }: { accion: (datos: FormData) => Promise<void>; campo: string; id: string; texto?: string }) {
  return (
    <form action={accion}>
      <input type="hidden" name={campo} value={id} />
      <input type="hidden" name="accion" value="autorizar" />
      <BotonEnviar className="capsula capsula-sm capsula-exito" icono={<IconoPalomita tam={14} />} textoGuardando="Autorizando…">
        {texto}
      </BotonEnviar>
    </form>
  );
}

export function PorAutorizar({
  solicitudes,
  rutas,
  puedeAutorizar,
  rastreo,
}: {
  solicitudes: SolicitudOC[];
  rutas: RutaPorAutorizar[];
  puedeAutorizar: boolean;
  /** Dirección de Rastreo, para "Ver la ruta". */
  rastreo: string;
}) {
  if (solicitudes.length === 0 && rutas.length === 0) return null;
  const ahora = Date.now();
  const espera = <span className="text-xs font-semibold text-amber-800">Espera a Meche</span>;

  return (
    <>
      {rutas.map((ruta) => (
        <Renglon
          key={ruta.id}
          icono={<IconoCamion tam={16} />}
          panel="Rastreo"
          titulo={
            <>
              {primerNombre(ruta.pedidaPor)} mandó la ruta de {ruta.chofer} para {cuando(ruta.fecha)}
            </>
          }
          detalle={
            <>
              {ruta.paradas} {ruta.paradas === 1 ? "parada" : "paradas"} · {ruta.folios} {ruta.folios === 1 ? "folio" : "folios"} · {haceCuanto(ruta.pedidaEn, ahora)} · al autorizarla le llega al chofer
            </>
          }
          acciones={
            <>
              <a href={`${rastreo}/panel/rutas/${ruta.id}`} target="_blank" rel="noopener" className="capsula capsula-sm capsula-normal">
                Ver la ruta
                <IconoFlecha tam={13} />
              </a>
              {puedeAutorizar ? (
                <>
                  <Autorizar accion={contestarRutaAccion} campo="rutaId" id={ruta.id} />
                  <NoAutorizar accion={contestarRutaAccion} campo="rutaId" id={ruta.id} para={primerNombre(ruta.pedidaPor)} />
                </>
              ) : (
                espera
              )}
            </>
          }
        />
      ))}

      {solicitudes.map((solicitud) =>
        solicitud.estado === "pendiente" ? (
          <Renglon
            key={solicitud.id}
            icono={<IconoEscudo tam={16} />}
            panel="Producción"
            titulo={
              <>
                {primerNombre(solicitud.pedidaPor)} pide cambiar la OC del Pedido {solicitud.pedido}:{" "}
                <span className="font-normal text-slate-500 line-through">{solicitud.ocAntes ?? "sin OC"}</span> →{" "}
                <span className="tabular-nums">{solicitud.ocNueva}</span>
              </>
            }
            detalle={
              <>
                «{solicitud.motivo}» · {solicitud.marca} · {solicitud.piezas.toLocaleString("es-MX")} piezas · {haceCuanto(solicitud.creadaEn, ahora)}
                {solicitud.ocRepetidaEn.length ? ` · ojo: el pedido ${solicitud.ocRepetidaEn.join(", ")} ya tiene esa OC` : ""}
              </>
            }
            acciones={
              puedeAutorizar ? (
                <>
                  <Autorizar accion={contestarCambioOCAccion} campo="solicitudId" id={solicitud.id} />
                  <NoAutorizar accion={contestarCambioOCAccion} campo="solicitudId" id={solicitud.id} para={primerNombre(solicitud.pedidaPor)} />
                </>
              ) : (
                espera
              )
            }
          />
        ) : (
          <Renglon
            key={solicitud.id}
            tono={solicitud.estado === "autorizada" ? "bien" : "mal"}
            icono={solicitud.estado === "autorizada" ? <IconoPalomita tam={15} /> : <IconoEquis tam={13} />}
            panel="Producción"
            titulo={
              <>
                {solicitud.estado === "autorizada" ? "Autorizado" : "No autorizado"} por {primerNombre(solicitud.respondidaPor)}: Pedido {solicitud.pedido}{" "}
                {solicitud.estado === "autorizada" ? `ahora tiene ${solicitud.ocNueva}` : `se queda con ${solicitud.ocAntes ?? "la de antes"}`}
              </>
            }
            detalle={<>{solicitud.nota ? `«${solicitud.nota}» · ` : ""}a las {hora(solicitud.respondidaEn)}</>}
            acciones={
              puedeAutorizar && solicitud.sePuedeDeshacer ? (
                <form action={contestarCambioOCAccion}>
                  <input type="hidden" name="solicitudId" value={solicitud.id} />
                  <input type="hidden" name="accion" value="deshacer" />
                  <BotonEnviar className="capsula capsula-sm capsula-normal" textoGuardando="Deshaciendo…">
                    Deshacer
                  </BotonEnviar>
                </form>
              ) : null
            }
          />
        ),
      )}
    </>
  );
}
