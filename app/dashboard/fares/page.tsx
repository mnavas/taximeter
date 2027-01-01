import { officeTx } from "@/lib/lang";
import { createAdminClient } from "@/lib/supabase/admin";
import { createTier } from "@/lib/actions";
import FareTierForm, { type FareValues } from "@/components/dashboard/FareTierForm";
import { Icon } from "@/components/brand";
import { SubmitButton } from "@/components/forms";
import type { FareTier, FareParameter } from "@/lib/types";

export const dynamic = "force-dynamic";

const KEYS: (keyof FareValues)[] = ["flagfall", "per_km", "per_min_wait", "night_surcharge", "booking_fee", "minimum_fare"];

export default async function FaresPage() {
  const tx = await officeTx();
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
          <h1 className="tm-h1">{tx("Tarifas", "Fares")}</h1>
          <p>
            {tx("Cada valor que cobra el taxímetro, por categoría. El taxímetro de al lado calcula una carrera mientras escribes. No se cobra nada que no hayas puesto aquí.", "Every amount the meter charges, by category. The meter alongside works out a ride as you type. Nothing is charged that you haven't entered here.")}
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
          <span className="tm-btn-ghost" style={{ padding: "10px 14px" }}><Icon name="plus" size={16} />{tx(" Agregar una categoría", " Add a category")}</span>
        </summary>
        <div className="tm-add-body tm-card tm-card-pad" style={{ marginTop: 12 }}>
          <form action={createTier} style={{ display: "grid", gap: 14 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12 }}>
              <label className="tm-field"><span>{tx("Nombre *", "Name *")}</span><input className="tm-input" name="name" placeholder={tx("Lujo", "Luxury")} required /></label>
              <label className="tm-field"><span>{tx("Descripción", "Description")}</span><input className="tm-input" name="description" placeholder={tx("Sedán de lujo, asientos de cuero", "Luxury sedan, leather seats")} /></label>
              <input type="hidden" name="sort_order" value={tierList.length + 1} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <SubmitButton icon="plus" pending={tx("Agregando…", "Adding…")} done={tx("Categoría agregada. Pon sus valores arriba", "Category added. Enter its amounts above")}>{tx("Agregar categoría", "Add category")}</SubmitButton>
              <span className="tm-muted" style={{ fontSize: 12.5 }}>{tx("Después márcala en los taxis que pueden atenderla.", "Then tick it on the taxis that can take it.")}</span>
            </div>
          </form>
        </div>
      </details>
    </section>
  );
}
