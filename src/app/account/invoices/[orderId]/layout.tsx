import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Order Invoice & Receipt | ModularCabins.com",
  description: "Official printable invoice and receipt for order on ModularCabins.com.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function InvoiceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
