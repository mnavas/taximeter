import { officeTx } from "@/lib/lang";
import FleetMap from "@/components/dashboard/FleetMap";

export const dynamic = "force-dynamic";

export default async function MapPage() {
  const tx = await officeTx();
  return (
    <section>
      <div className="tm-page-head tm-in" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="tm-h1">{tx("Mapa en vivo", "Live map")}</h1>
          <p>{tx("Todos los taxis en servicio, en movimiento. Toca uno de la lista para ir a él.", "Every taxi on duty, moving. Tap one in the list to go to it.")}</p>
        </div>
      </div>
      <FleetMap />
    </section>
  );
}
