import { Metadata } from "next";
import SignupClient from "@/app/signup/SignupClient";

export const metadata: Metadata = {
  title: "Create Customer Account | TinyHomes.co",
  description: "Register for your TinyHomes.co customer account to access blueprints, architectural CAD files, and order tracking.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AccountSignupPage() {
  return <SignupClient />;
}
