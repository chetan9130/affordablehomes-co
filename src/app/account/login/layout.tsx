import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Customer Login | ModularCabins.com",
  description: "Secure customer account login portal for ModularCabins.com.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
