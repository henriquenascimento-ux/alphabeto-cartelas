import { readCatalogState } from "../../../server/catalog-state";
import { sharedJson } from "../../../server/shared-storage";
import { OFFICIAL_PALETTES } from "../../../../ui/src/data/officialPalettes";
import type { Palette, PrinterProfile } from "../../../../ui/src/types";
import { catalogSampleId } from "../../../../ui/src/utils/catalogSampleIds";
import { comparePaletteRecency, getItemHex, getItemName, getItemReference, swatchReference } from "../../../../ui/src/utils/colorUtils";

export const dynamic = "force-dynamic";

const headers = { "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" };
const profileId = "cores-digitais";

export async function GET(): Promise<Response> {
  try {
    const { state, updatedAt } = await readCatalogState();
    const palettes: Palette[] = Array.isArray(state?.palettes) && state.palettes.length ? state.palettes : OFFICIAL_PALETTES;
    const profiles: PrinterProfile[] = Array.isArray(state?.printerProfiles) ? state.printerProfiles : [];
    const profile = profiles.find((entry) => entry?.id === profileId) ?? profiles[0];
    const overrides = profile?.overrides || profile?.hexes || {};
    const catalog = [...palettes].sort((first, second) => comparePaletteRecency(first.title, second.title)).map((palette) => ({
      id: palette.id,
      title: palette.title,
      colors: palette.items.flatMap((item, index) => {
        const name = getItemName(item);
        const hex = getItemHex(item, profileId, overrides, palette.id + ":" + index);
        if (!name || !/^#[0-9A-F]{6}$/.test(hex)) return [];
        return [{ id: catalogSampleId(item, index), name, reference: swatchReference(getItemReference(item)), hex }];
      }),
    }));
    return sharedJson({ palettes: catalog, updatedAt }, 200, headers);
  } catch (error) {
    console.error("Linked catalog read failed", error);
    return sharedJson({ code: "catalog_unavailable" }, 503, headers);
  }
}
