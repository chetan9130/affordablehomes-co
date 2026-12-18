import { Metadata } from "next";
import CustomerLoginPage from "@/app/account/login/page";

export const metadata: Metadata = {
  title: "Customer Sign In | AffordableHomes.co",
  description: "Sign in to your AffordableHomes.co customer account to access your blueprint downloads, CAD files, and orders.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function LoginPage() {
  return <CustomerLoginPage />;
}
