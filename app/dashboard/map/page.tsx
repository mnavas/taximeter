import FleetMap from "@/components/dashboard/FleetMap";

export const dynamic = "force-dynamic";

export default function MapPage() {
  return (
    <section>
      <div className="tm-page-head tm-in" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="tm-h1">Live map</h1>
          <p>Every taxi on duty, as it moves. Click one in the list to jump to it.</p>
        </div>
      </div>
      <FleetMap />
    </section>
  );
}
