import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { OrderForm } from "@/components/OrderForm";
import { BRAND_NAME } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/edit-order/$id")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `Редактирование заказа — ${BRAND_NAME}` },
      { name: "description", content: "Изменение заказа на чистку ковров до того, как водитель принял его в работу." },
      { property: "og:title", content: `Редактирование заказа — ${BRAND_NAME}` },
      { property: "og:description", content: "Клиент, адрес, дата, ковры и цены — правки до этапа «Принял»." },
    ],
  }),
  component: () => (
    <RoleGuard allow="admin">
      <EditOrderPage />
    </RoleGuard>
  ),
});

function EditOrderPage() {
  const { id } = useParams({ from: "/_authenticated/edit-order/$id" });
  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Редактирование заказа</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Обновите адрес, телефон, дату, тариф или комментарий.
          </p>
        </div>
        <Link to="/orders" className="btn btn-outline">
          <ArrowLeft className="h-4 w-4" />
          К заказам
        </Link>
      </div>
      <OrderForm selfPickup={false} orderId={id} />
    </div>
  );
}
