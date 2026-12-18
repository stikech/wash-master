import { createFileRoute } from "@tanstack/react-router";
import { RoleGuard } from "@/components/RoleGuard";
import { OrderForm } from "@/components/OrderForm";
import { BRAND_NAME } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/self-pickup")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `Самовывоз — ${BRAND_NAME}` },
      { name: "description", content: "Оформление самовывоза: ковры сразу передаются стирщику, без водителя." },
      { property: "og:title", content: `Самовывоз — ${BRAND_NAME}` },
      { property: "og:description", content: "Ковры принимаются на месте и сразу уходят в стирку." },
    ],
  }),
  component: () => (
    <RoleGuard allow="admin">
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Самовывоз</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Клиент привёз ковры сам — заказ сразу уходит стирщику, без водителя.
          </p>
        </div>
        <OrderForm selfPickup />
      </div>
    </RoleGuard>
  ),
});
