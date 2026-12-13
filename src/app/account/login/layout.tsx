import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Customer Login | AffordableHomes.co",
  description: "Secure customer account login portal for AffordableHomes.co.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
