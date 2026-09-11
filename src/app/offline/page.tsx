import { OfflineScreen } from "@/components/pwa/offline-screen";

export const dynamic = "force-static";

export const metadata = {
  title: "Offline",
  description: "StockSync is not connected right now.",
};

export default function OfflinePage() {
  return <OfflineScreen />;
}
