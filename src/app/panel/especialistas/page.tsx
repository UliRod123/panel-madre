import { connection } from "next/server";
import { requerirCuenta } from "@/lib/sesion";
import { leerMensajes } from "@/lib/formulario";
import { especialistasPorAprobar, leerEspecialistas } from "@/lib/paneles";
import { puedeAutorizar } from "@/lib/solicitudes";
import { hora } from "@/lib/fechas";
import { ConAcceso, PorAprobar, SinAcceso } from "@/components/especialistas";
import { IconoAlerta, IconoFlecha } from "@/components/iconos";

export const metadata = { title: "Especialistas" };

/** La web de especialistas, donde ópticas y optometristas piden lentes. */
const WEB = (process.env.WEB_ESPECIALISTAS_URL || "https://franjalc.com").replace(/\/+$/, "");

/**
 * Especialistas de la web: quién se registró, a quién se aprueba y quién ya
 * pide. La lista y las respuestas viven en Pedidos (función
 * `especialistas-madre`); aquí no se guarda nada.
 */
export default async function PaginaEspecialistas({ searchParams }: PageProps<"/panel/especialistas">) {
  await connection();
  const cuenta = await requerirCuenta();
  const [lectura, parametros] = await Promise.all([leerEspecialistas(), searchParams]);
  const { ok, error } = leerMensajes(parametros);
  const autoriza = puedeAutorizar(cuenta);
  const ahora = Date.now();

  const porAprobar = especialistasPorAprobar(lectura);
  const lista = lectura.estado === "ok" ? lectura.datos.lista : [];
  const conAcceso = lista.filter((especialista) => especialista.estatus === "aprobado");
  const sinAcceso = lista.filter((especialista) => especialista.estatus === "rechazado" || especialista.estatus === "retirado");
  const pedidosWeb = lista.reduce((suma, especialista) => suma + especialista.pedidos, 0);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-marca-950 sm:text-3xl">Especialistas de la web</h1>
          <p className="text-sm text-slate-600">
            Ópticas, optometristas y oftalmólogos que se registran en la web para pedir lentes. Nadie puede pedir hasta que se aprueba
            aquí. Sus pedidos llegan a Pedidos en <strong>Mostrador</strong>, cada uno con su número WEB (por ejemplo, WEB-1001).
          </p>
        </div>
        <a href={WEB} target="_blank" rel="noopener" className="capsula capsula-sm capsula-normal">
          Abrir la web
          <IconoFlecha tam={13} />
        </a>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-950">{error}</p>
      ) : null}
      {ok ? (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-950">{ok}</p>
      ) : null}

      {lectura.estado === "sin-configurar" ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-600">
          <p className="font-bold text-slate-800">Falta conectar Pedidos.</p>
          <p className="mt-1">
            En Vercel, pon <code className="rounded bg-white px-1 py-0.5 text-xs ring-1 ring-slate-200">{lectura.falta}</code> con la misma clave
            que tiene Pedidos en su RESUMEN_SECRETO.
          </p>
        </div>
      ) : lectura.estado === "error" ? (
        <div role="alert" className="flex gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-950">
          <span className="mt-0.5 flex-none text-rose-700"><IconoAlerta tam={16} /></span>
          <div>
            <p className="font-bold">No se pudo leer la lista de especialistas ahora.</p>
            <p className="mt-1">{lectura.mensaje}</p>
            <p className="mt-1 text-rose-800/80">La web y Pedidos siguen funcionando aparte. Vuelve a abrir esta pantalla en un momento.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 sm:max-w-xl">
            <Cifra etiqueta="Por aprobar" valor={porAprobar.length} tono={porAprobar.length ? "text-amber-700" : "text-slate-900"} />
            <Cifra etiqueta="Con acceso" valor={conAcceso.length} />
            <Cifra etiqueta="Pedidos web" valor={pedidosWeb} />
          </div>

          <section className="tarjeta overflow-visible" aria-labelledby="titulo-por-aprobar">
            <h2 id="titulo-por-aprobar" className="border-b border-slate-200/80 px-4 py-3.5 text-lg font-bold text-marca-950 sm:px-5">
              Por aprobar
            </h2>
            {porAprobar.length ? (
              <ul className="divide-y divide-slate-100 [&>li:last-child]:rounded-b-2xl">
                {porAprobar.map((especialista) => (
                  <PorAprobar key={especialista.id} especialista={especialista} puedeAutorizar={autoriza} ahora={ahora} />
                ))}
              </ul>
            ) : (
              <p className="px-4 py-4 text-sm text-slate-600 sm:px-5">
                {lista.length ? "Nadie espera respuesta." : "Nadie se ha registrado todavía. Cuando alguien se registre en la web, sale aquí y en Hoy."}
              </p>
            )}
          </section>

          <section className="tarjeta overflow-visible" aria-labelledby="titulo-con-acceso">
            <h2 id="titulo-con-acceso" className="border-b border-slate-200/80 px-4 py-3.5 text-lg font-bold text-marca-950 sm:px-5">
              Con acceso <span className="text-sm font-normal text-slate-500">· pueden pedir</span>
            </h2>
            {conAcceso.length ? (
              <ul className="divide-y divide-slate-100">
                {conAcceso.map((especialista) => (
                  <ConAcceso key={especialista.id} especialista={especialista} puedeAutorizar={autoriza} />
                ))}
              </ul>
            ) : (
              <p className="px-4 py-4 text-sm text-slate-600 sm:px-5">Todavía no hay especialistas aprobados.</p>
            )}
          </section>

          {sinAcceso.length ? (
            <details className="tarjeta group overflow-visible [&>summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3.5 sm:px-5">
                <span className="text-lg font-bold text-marca-950">
                  Sin acceso{" "}
                  <span className="text-sm font-normal text-slate-500">
                    · {sinAcceso.length} {sinAcceso.length === 1 ? "no aprobado o con el acceso quitado" : "no aprobados o con el acceso quitado"}
                  </span>
                </span>
                <span className="text-slate-400 transition-transform duration-150 group-open:rotate-90" aria-hidden>›</span>
              </summary>
              <ul className="divide-y divide-slate-100 border-t border-slate-200/80">
                {sinAcceso.map((especialista) => (
                  <SinAcceso key={especialista.id} especialista={especialista} puedeAutorizar={autoriza} />
                ))}
              </ul>
            </details>
          ) : null}

          <p className="text-xs text-slate-500">
            {autoriza
              ? "Lo que contestas aquí se guarda en Pedidos con tu nombre."
              : "Solo quien autoriza cambios (y el dueño) aprueba o quita el acceso."}{" "}
            Leído a las {hora(lectura.datos.generadoEn)}
          </p>
        </>
      )}
    </div>
  );
}

function Cifra({ etiqueta, valor, tono = "text-slate-900" }: { etiqueta: string; valor: number; tono?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-white px-3 py-2.5 ring-1 ring-slate-200/70">
      <p className="truncate text-[11px] font-bold tracking-[0.08em] text-slate-500 uppercase">{etiqueta}</p>
      <p className={`mt-0.5 text-2xl leading-tight font-bold tracking-[-0.03em] tabular-nums ${tono}`}>{valor}</p>
    </div>
  );
}
