import { createAdminClient } from "@/lib/supabase/admin";
import { createTier } from "@/lib/actions";
import FareTierForm, { type FareValues } from "@/components/dashboard/FareTierForm";
import { Icon } from "@/components/brand";
import { SubmitButton } from "@/components/forms";
import type { FareTier, FareParameter } from "@/lib/types";

export const dynamic = "force-dynamic";

const KEYS: (keyof FareValues)[] = ["flagfall", "per_km", "per_min_wait", "night_surcharge", "booking_fee", "minimum_fare"];

export default async function FaresPage() {
  const supa = createAdminClient();
  const [{ data: tiers }, { data: params }, { data: company }] = await Promise.all([
    supa.from("fare_tier").select("*").order("sort_order"),
    supa.from("fare_parameter").select("*"),
    supa.from("company").select("wait_time_billing").limit(1).maybeSingle(),
  ]);
  const tierList = (tiers ?? []) as FareTier[];
  const paramList = (params ?? []) as FareParameter[];
  const valuesFor = (tierId: string) =>
    Object.fromEntries(
      KEYS.map((k) => [k, Number(paramList.find((p) => p.tier_id === tierId && p.key === k)?.amount ?? 0)])
    ) as FareValues;
  const billWait = company?.wait_time_billing ?? true;

  return (
    <section>
      <div className="tm-page-head tm-in">
        <div>
          <h1 className="tm-h1">Tarifas</h1>
          <p>
            Cada valor que cobra el taxímetro, por categoría. El taxímetro de al lado calcula una carrera mientras escribes. No se cobra nada que no hayas puesto aquí.
          </p>
        </div>
      </div>

      <div style={{ display: "grid", gap: 16 }}>
        {tierList.map((t, i) => (
          <FareTierForm
            key={t.id}
            tierId={t.id}
            name={t.name}
            description={t.description}
            values={valuesFor(t.id)}
            billWait={billWait}
            index={i}
          />
        ))}
      </div>

      <details className="tm-add tm-in tm-in-4" open={tierList.length === 0} style={{ marginTop: 18 }}>
        <summary>
          <span className="tm-btn-ghost" style={{ padding: "10px 14px" }}><Icon name="plus" size={16} /> Agregar una categoría</span>
        </summary>
        <div className="tm-add-body tm-card tm-card-pad" style={{ marginTop: 12 }}>
          <form action={createTier} style={{ display: "grid", gap: 14 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12 }}>
              <label className="tm-field"><span>Nombre *</span><input className="tm-input" name="name" placeholder="Lujo" required /></label>
              <label className="tm-field"><span>Descripción</span><input className="tm-input" name="description" placeholder="Sedán de lujo, asientos de cuero" /></label>
              <input type="hidden" name="sort_order" value={tierList.length + 1} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <SubmitButton icon="plus" pending="Agregando…" done="Categoría agregada. Pon sus valores arriba">Agregar categoría</SubmitButton>
              <span className="tm-muted" style={{ fontSize: 12.5 }}>Después márcala en los taxis que pueden atenderla.</span>
            </div>
          </form>
        </div>
      </details>
    </section>
  );
}
