import { Metadata } from "next";
import CustomerLoginPage from "@/app/account/login/page";

export const metadata: Metadata = {
  title: "Customer Sign In | ModularCabins.com",
  description: "Sign in to your ModularCabins.com customer account to access your blueprint downloads, CAD files, and orders.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function LoginPage() {
  return <CustomerLoginPage />;
}
