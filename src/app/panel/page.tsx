import { connection } from "next/server";
import { requerirCuenta } from "@/lib/sesion";
import { leerMensajes } from "@/lib/formulario";
import { direccionDeRastreo, especialistasPorAprobar, leerEspecialistas, leerLosTres, pendientes } from "@/lib/paneles";
import { puedeAutorizar } from "@/lib/solicitudes";
import { hora } from "@/lib/fechas";
import { RecargaAutomatica } from "@/components/interacciones";
import { LoQueHayQueVer, TarjetaPedidos, TarjetaProduccion, TarjetaRastreo } from "@/components/tarjetas";

export const metadata = { title: "Hoy" };

/**
 * Hoy en los tres paneles. Cada uno se lee de su propio sistema al abrir la
 * pantalla y cada minuto mientras se tenga a la vista. De Pedidos también se
 * lee quién se registró en la web de especialistas, por su lado: si esa lista
 * falla, lo demás se ve igual.
 */
export default async function PaginaHoy({ searchParams }: PageProps<"/panel">) {
  await connection();
  const cuenta = await requerirCuenta();
  const { ok, error } = leerMensajes(await searchParams);
  const [lecturas, especialistas] = await Promise.all([leerLosTres(), leerEspecialistas()]);
  const solicitudes = lecturas.produccion.estado === "ok" ? (lecturas.produccion.datos.solicitudes ?? []) : [];
  const rutas = lecturas.rastreo.estado === "ok" ? (lecturas.rastreo.datos.rutasPorAutorizar ?? []) : [];
  const lista = pendientes(lecturas);
  const leidos = [lecturas.produccion, lecturas.rastreo, lecturas.pedidos].filter((lectura) => lectura.estado === "ok").length;
  const { fuentes } = lecturas;

  return (
    <div className="space-y-5">
      <RecargaAutomatica />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-marca-950 sm:text-3xl">Cómo va el día</h1>
          <p className="text-sm text-slate-600">Producción, rutas y pedidos, sin abrir cada panel.</p>
        </div>
        <p className="text-xs text-slate-500">Actualizado a las {hora(new Date())} · se actualiza solo cada minuto</p>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-950">{error}</p>
      ) : null}
      {ok ? (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-950">{ok}</p>
      ) : null}

      <LoQueHayQueVer
        lista={lista}
        leidos={leidos}
        nombres={{ produccion: fuentes.produccion.nombre, rastreo: fuentes.rastreo.nombre, pedidos: fuentes.pedidos.nombre }}
        solicitudes={solicitudes}
        rutas={rutas}
        especialistas={especialistasPorAprobar(especialistas)}
        especialistasError={especialistas.estado === "error" ? especialistas.mensaje : null}
        puedeAutorizar={puedeAutorizar(cuenta)}
        rastreo={direccionDeRastreo()}
      />

      <div className="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <TarjetaProduccion fuente={fuentes.produccion} lectura={lecturas.produccion} />
        <TarjetaRastreo fuente={fuentes.rastreo} lectura={lecturas.rastreo} />
        <TarjetaPedidos fuente={fuentes.pedidos} lectura={lecturas.pedidos} />
      </div>
    </div>
  );
}
