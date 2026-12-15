import type { Metadata } from "next";
import BoxBuilderClient from "@/components/boxbuilder/BoxBuilderClient";

export const metadata: Metadata = {
  title: "নিজের বক্স সাজান · AL-KAWSAR",
  description:
    "প্যাকেজিং বাছুন, পছন্দের খেজুরে বক্স ভরান, রিবন ও শুভেচ্ছা কার্ডে সাজান — নিজের বক্স নিজেই সাজান, AL-KAWSAR।",
};

export default function BoxBuilderPage() {
  return <BoxBuilderClient />;
}
