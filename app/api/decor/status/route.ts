import { getSharedStorage, sharedJson } from "@/app/server/shared-storage";

export const dynamic = "force-dynamic";

const BUNDLED_FILES = [
  "CURVAS.png",
  "NUVEM.png",
  "ARCO IRIS.png",
  "RAIO.png",
  "FLOR.png",
  "FLOR 2.png",
  "CEREJA.png",
  "CORAÇÃO.png",
  "ESTRELA VERMELHA.png",
  "CASA.png",
  "MATINHO.png",
  "VESTO.png",
  "ZIG.png",
  "ZIG 2.png",
  "CANTO.png",
  "CANTO 2.png",
];

export async function GET(): Promise<Response> {
  try {
    const { bucket } = getSharedStorage();
    const uploaded = await bucket.list({
      prefix: "decor/uploads/",
      limit: 1000,
      include: ["customMetadata"],
    });
    const assets: Record<string, string> = {};
    for (const object of uploaded.objects) {
      const fileName = object.customMetadata?.fileName;
      if (fileName) {
        assets[fileName] = `/api/decor/file?key=${encodeURIComponent(object.key)}`;
      }
    }
    const customNames = uploaded.objects
      .map((object: { customMetadata?: Record<string, string> }) => object.customMetadata?.fileName)
      .filter((name: string | undefined): name is string => Boolean(name));
    return sharedJson({
      ok: true,
      files: [...new Set([...BUNDLED_FILES, ...customNames])],
      assets,
    });
  } catch (error) {
    console.error("Decor status read failed", error);
    return sharedJson({ ok: true, files: BUNDLED_FILES, assets: {} });
  }
}
