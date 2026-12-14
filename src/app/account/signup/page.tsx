import { Metadata } from "next";
import SignupClient from "@/app/signup/SignupClient";

export const metadata: Metadata = {
  title: "Create Customer Account | ModularCabins.com",
  description: "Register for your ModularCabins.com customer account to access blueprints, architectural CAD files, and order tracking.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AccountSignupPage() {
  return <SignupClient />;
}
