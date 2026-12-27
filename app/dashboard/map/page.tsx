import FleetMap from "@/components/dashboard/FleetMap";

export const dynamic = "force-dynamic";

export default function MapPage() {
  return (
    <section>
      <div className="tm-page-head tm-in" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="tm-h1">Mapa en vivo</h1>
          <p>Todos los taxis en servicio, en movimiento. Toca uno de la lista para ir a él.</p>
        </div>
      </div>
      <FleetMap />
    </section>
  );
}
