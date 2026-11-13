import { serviceRoute } from "@/lib/http/route";
import { getSettings } from "@/modules/settings/service";

export const GET = serviceRoute(async () => {
  const settings = await getSettings();
  return {
    businessName: settings.businessName,
    currencyCode: settings.currencyCode,
    currencySymbol: settings.currencySymbol,
  };
});
