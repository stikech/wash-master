import { createFileRoute } from "@tanstack/react-router";
import { RoleGuard } from "@/components/RoleGuard";
import { OrderForm } from "@/components/OrderForm";
import { BRAND_NAME } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/new-order")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `Новый заказ — ${BRAND_NAME}` },
      { name: "description", content: "Заказ на чистку ковров: клиент, адрес, ковры с размерами и ценой." },
      { property: "og:title", content: `Новый заказ — ${BRAND_NAME}` },
      { property: "og:description", content: "Клиент, адрес, дата и список ковров с размерами и ценой." },
    ],
  }),
  component: () => (
    <RoleGuard allow="admin">
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Новый заказ</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Заявка на выезд водителя и забор ковров по указанному адресу.
          </p>
        </div>
        <OrderForm selfPickup={false} />
      </div>
    </RoleGuard>
  ),
});
