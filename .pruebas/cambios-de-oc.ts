/**
 * Contestar los cambios de orden de compra de Producción, contra un Producción
 * simulado (no se llama al de verdad). No usa la base.
 * Ejecutar desde la raíz: npx tsx --conditions=react-server .pruebas/cambios-de-oc.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { ErrorDeCaptura } from "@/lib/formulario";
import { contestarCambioOC, contestarRuta, puedeAutorizar } from "@/lib/solicitudes";

const CLAVE = "clave-de-prueba-larga-123456";
const ID = "cmx4abcdef0000aaaa1111bbbb";
const recibido: { url?: string; cuerpo?: unknown; clave?: string }[] = [];

function produccion() {
  return new Promise<{ url: string; cerrar: () => void }>((listo) => {
    const s = http.createServer((req, res) => {
      let texto = "";
      req.on("data", (pedazo) => (texto += pedazo));
      req.on("end", () => {
        recibido.push({ url: req.url, cuerpo: texto ? JSON.parse(texto) : null, clave: req.headers.authorization });
        res.setHeader("content-type", "application/json");
        if (req.headers.authorization !== `Bearer ${CLAVE}`) {
          res.writeHead(401);
          return void res.end(JSON.stringify({ error: "Clave incorrecta" }));
        }
        const cuerpo = JSON.parse(texto);
        if (req.url?.startsWith("/api/rutas/")) {
          return void res.end(JSON.stringify({ ok: true, mensaje: "Autorizada: a Juan ya le llegó su ruta del 02/12." }));
        }
        if (cuerpo.quien?.usuario === "marisol") {
          res.writeHead(409);
          return void res.end(JSON.stringify({ error: "No puedes autorizar tu propia solicitud: la contesta otra jefa." }));
        }
        res.end(JSON.stringify({ ok: true, mensaje: `Autorizado: el pedido 12 ya tiene OC-2.` }));
      });
    });
    s.listen(0, () => listo({ url: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, cerrar: () => s.close() }));
  });
}

async function falla(promesa: Promise<unknown>, texto: RegExp) {
  await assert.rejects(promesa, (error) => error instanceof ErrorDeCaptura && texto.test(error.message));
}

async function principal() {
  const servidor = await produccion();
  process.env.PRODUCCION_URL = `${servidor.url}/`;
  process.env.RASTREO_URL = servidor.url;
  process.env.RESUMEN_SECRETO_PRODUCCION = CLAVE;
  process.env.RESUMEN_SECRETO_RASTREO = CLAVE;
  const meche = { nombre: "Meche", usuario: "meche", autorizaCambiosOC: true, esDueno: false };
  assert.equal(puedeAutorizar({ autorizaCambiosOC: false, esDueno: true }), true, "el dueño también autoriza");
  assert.equal(puedeAutorizar({ autorizaCambiosOC: false, esDueno: false }), false);
  try {
    // Sin permiso no se manda nada.
    await falla(contestarCambioOC({ id: ID, accion: "autorizar", cuenta: { ...meche, autorizaCambiosOC: false } }), /no autoriza/);
    await falla(contestarRuta({ id: ID, accion: "autorizar", cuenta: { ...meche, autorizaCambiosOC: false } }), /no autoriza/);
    assert.equal(recibido.length, 0);
    await falla(contestarCambioOC({ id: "../../otra", accion: "autorizar", cuenta: meche }), /No se encontró/);

    const mensaje = await contestarCambioOC({ id: ID, accion: "autorizar", nota: "  ", cuenta: meche });
    assert.match(mensaje, /Autorizado/);
    assert.equal(recibido[0].url, `/api/solicitudes/${ID}`);
    assert.equal(recibido[0].clave, `Bearer ${CLAVE}`);
    assert.deepEqual(recibido[0].cuerpo, { accion: "autorizar", nota: null, quien: { nombre: "Meche", usuario: "meche" } });

    // Las rutas de Rastreo van a su propia dirección, con su propia clave.
    const ruta = await contestarRuta({ id: ID, accion: "autorizar", cuenta: { ...meche, autorizaCambiosOC: false, esDueno: true } });
    assert.match(ruta, /Autorizada/);
    assert.equal(recibido[1].url, `/api/rutas/${ID}/autorizacion`);
    assert.deepEqual(recibido[1].cuerpo, { accion: "autorizar", nota: null, quien: { nombre: "Meche", usuario: "meche" } });

    // Lo que contesta Producción se le enseña tal cual.
    await falla(contestarCambioOC({ id: ID, accion: "rechazar", cuenta: { ...meche, usuario: "marisol" } }), /tu propia solicitud/);
    process.env.RESUMEN_SECRETO_PRODUCCION = "otra-clave-larga-de-prueba-99";
    await falla(contestarCambioOC({ id: ID, accion: "rechazar", cuenta: meche }), /no coincide/);
    process.env.RESUMEN_SECRETO_PRODUCCION = "";
    await falla(contestarCambioOC({ id: ID, accion: "rechazar", cuenta: meche }), /Falta conectar/);
    process.env.RESUMEN_SECRETO_PRODUCCION = CLAVE;
    process.env.PRODUCCION_URL = "http://127.0.0.1:9";
    await falla(contestarCambioOC({ id: ID, accion: "rechazar", cuenta: meche }), /No se pudo llegar|no contestó/);
    console.log("✓ cambios de orden de compra y rutas desde el panel madre");
  } finally {
    servidor.cerrar();
  }
}

principal().catch((error) => {
  console.error(error);
  process.exit(1);
});
