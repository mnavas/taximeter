import Placeholder from "@/components/dashboard/Placeholder";

export default function ReportsPage() {
  return (
    <Placeholder
      title="Reports"
      version="v0.4"
      intro="Until then, today's takings and trips are on the Overview."
      features={[
        { icon: "cash", title: "Earnings per driver", text: "Takings, cash vs QR, over any date range." },
        { icon: "clock", title: "Hours and mileage", text: "Time on duty, kilometres driven, trips per shift." },
        { icon: "fare", title: "Tier breakdown", text: "Which tiers riders choose and what they bring in." },
        { icon: "route", title: "Route history", text: "Every trip's route, applied tier and fare snapshot." },
      ]}
    />
  );
}
