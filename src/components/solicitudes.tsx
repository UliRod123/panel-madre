import type { SolicitudOC } from "@/lib/paneles";
import { hora } from "@/lib/fechas";
import { contestarCambioOCAccion } from "@/server/solicitudes";
import { BotonEnviar } from "@/components/interacciones";
import { IconoEquis, IconoEscudo, IconoPalomita } from "@/components/iconos";

/* ============================================================================
   Por autorizar: los cambios de orden de compra de Producción

   Arriba de "Lo que hay que ver", con el porqué en una línea. Quien autoriza
   (Meche) contesta aquí mismo; "No autorizar" pide una nota opcional que le
   llega a quien lo pidió. Lo que se contestó hace unos minutos sigue a la
   vista con "Deshacer", por si se tocó el botón equivocado.
   ========================================================================== */

function haceCuanto(iso: string, ahora: number): string {
  const minutos = Math.max(0, Math.round((ahora - new Date(iso).getTime()) / 60_000));
  if (minutos < 1) return "hace un momento";
  if (minutos < 60) return `hace ${minutos} min`;
  return `desde las ${hora(iso)}`;
}

export function PorAutorizar({ solicitudes, puedeAutorizar }: { solicitudes: SolicitudOC[]; puedeAutorizar: boolean }) {
  if (solicitudes.length === 0) return null;
  const ahora = Date.now();
  return (
    <ul className="divide-y divide-amber-100 border-b border-amber-100">
      {solicitudes.map((solicitud) =>
        solicitud.estado === "pendiente" ? (
          <li key={solicitud.id} className="bg-amber-50/70 px-4 py-4 sm:px-5" data-solicitud={solicitud.id}>
            <div className="flex gap-3.5">
              <span className="flex size-10 flex-none items-center justify-center rounded-xl bg-amber-100 text-amber-800" aria-hidden>
                <IconoEscudo tam={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold tracking-[0.08em] text-amber-800 uppercase">
                  Producción · por autorizar · {haceCuanto(solicitud.creadaEn, ahora)}
                </p>
                <p className="mt-1 text-[17px] leading-snug font-bold text-marca-950">
                  {solicitud.pedidaPor.split(/\s+/)[0]} pide cambiar la orden de compra del Pedido {solicitud.pedido}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-slate-700">
                  <span className="text-slate-500 tabular-nums line-through">{solicitud.ocAntes ?? "sin OC"}</span>
                  <span aria-hidden>→</span>
                  <span className="sr-only">a</span>
                  <strong className="text-slate-950 tabular-nums">{solicitud.ocNueva}</strong>
                  <span className="text-slate-500">
                    · {solicitud.marca} · {solicitud.piezas.toLocaleString("es-MX")} piezas
                  </span>
                </p>
                {solicitud.ocRepetidaEn.length > 0 ? (
                  <p className="mt-1 text-sm font-semibold text-rose-800">
                    Ojo: el pedido {solicitud.ocRepetidaEn.join(", ")} ya tiene esa orden de compra.
                  </p>
                ) : null}
                <p className="mt-2.5 rounded-xl border border-amber-200 bg-white px-3.5 py-2.5 text-sm text-amber-950">
                  <strong>Por qué:</strong> «{solicitud.motivo}»
                </p>
                {puedeAutorizar ? (
                  <div className="mt-3 flex flex-wrap items-start gap-2">
                    <form action={contestarCambioOCAccion}>
                      <input type="hidden" name="solicitudId" value={solicitud.id} />
                      <input type="hidden" name="accion" value="autorizar" />
                      <BotonEnviar className="capsula capsula-exito" icono={<IconoPalomita tam={15} />} textoGuardando="Autorizando…">
                        Autorizar
                      </BotonEnviar>
                    </form>
                    <details className="no-autorizar">
                      <summary className="capsula capsula-normal list-none text-rose-700 [&::-webkit-details-marker]:hidden">No autorizar</summary>
                      <form action={contestarCambioOCAccion} className="mt-2 flex w-[min(30rem,calc(100vw-6rem))] flex-wrap items-end gap-2">
                        <input type="hidden" name="solicitudId" value={solicitud.id} />
                        <input type="hidden" name="accion" value="rechazar" />
                        <div className="min-w-0 flex-1 basis-56">
                          <label className="rotulo" htmlFor={`nota-${solicitud.id}`}>
                            ¿Por qué no? <span className="font-normal text-slate-500">(opcional, le llega a {solicitud.pedidaPor.split(/\s+/)[0]})</span>
                          </label>
                          <input id={`nota-${solicitud.id}`} name="nota" className="campo" maxLength={120} placeholder="Esa OC es de otro pedido…" />
                        </div>
                        <BotonEnviar className="capsula capsula-peligro" icono={<IconoEquis tam={14} />} textoGuardando="Guardando…">
                          No autorizar
                        </BotonEnviar>
                      </form>
                    </details>
                  </div>
                ) : (
                  <p className="mt-2.5 text-sm text-slate-600">La contesta quien autoriza cambios de orden de compra (Meche).</p>
                )}
              </div>
            </div>
          </li>
        ) : (
          <li
            key={solicitud.id}
            className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5 ${
              solicitud.estado === "autorizada" ? "bg-emerald-50/70 text-emerald-950" : "bg-rose-50/70 text-rose-950"
            }`}
          >
            <span
              className={`flex size-8 flex-none items-center justify-center rounded-full text-white ${solicitud.estado === "autorizada" ? "bg-emerald-600" : "bg-rose-600"}`}
              aria-hidden
            >
              {solicitud.estado === "autorizada" ? <IconoPalomita tam={15} /> : <IconoEquis tam={13} />}
            </span>
            <p className="min-w-0 flex-1 basis-64 text-sm">
              <strong>{solicitud.estado === "autorizada" ? "Autorizado" : "No autorizado"}</strong> por {solicitud.respondidaPor ?? "—"}: Pedido{" "}
              {solicitud.pedido}{" "}
              {solicitud.estado === "autorizada"
                ? `ahora tiene ${solicitud.ocNueva}.`
                : `se queda con ${solicitud.ocAntes ?? "la de antes"}.`}
              {solicitud.nota ? <span className="block text-[13px]">«{solicitud.nota}»</span> : null}
            </p>
            {puedeAutorizar && solicitud.sePuedeDeshacer ? (
              <form action={contestarCambioOCAccion}>
                <input type="hidden" name="solicitudId" value={solicitud.id} />
                <input type="hidden" name="accion" value="deshacer" />
                <BotonEnviar className="capsula capsula-sm capsula-normal" textoGuardando="Deshaciendo…">
                  Deshacer
                </BotonEnviar>
              </form>
            ) : null}
          </li>
        ),
      )}
    </ul>
  );
}
