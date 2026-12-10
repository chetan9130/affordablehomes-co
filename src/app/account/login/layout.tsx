import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Customer Login | TinyHomes.co",
  description: "Secure customer account login portal for TinyHomes.co.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
