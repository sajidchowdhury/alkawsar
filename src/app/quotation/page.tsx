import type { Metadata } from "next";
import QuotationClient from "@/components/quotation/QuotationClient";

export const metadata: Metadata = {
  title: "Quotation · AL-KAWSAR",
  description:
    "খেজুর বাছুন, বক্স বা কেজি হিসাব করুন আর এক ট্যাপে WhatsApp-এ কোটেশন পাঠান — AL-KAWSAR।",
};

export default function QuotationPage() {
  return <QuotationClient />;
}
