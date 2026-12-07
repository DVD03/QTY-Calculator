import QuoteView from "@/components/CustomerQuote";

export const metadata = { title: "Quotation · Italanka Abrasive" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <QuoteView token={token} />;
}
