import CheckoutSheet from "@/components/checkout/CheckoutSheet";

export default function CheckoutPage({
  params,
}: {
  params: { slug: string };
}) {
  return <CheckoutSheet kitchenSlug={params.slug} />;
}
