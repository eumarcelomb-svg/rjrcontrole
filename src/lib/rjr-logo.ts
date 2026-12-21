import logoAsset from "@/assets/rjr-logo-oficial.png.asset.json";

// O caminho /__l5e só existe na hospedagem Lovable; a URL absoluta também funciona na Vercel.
export const rjrLogoUrl = new URL(logoAsset.url, "https://rjrcontrole.lovable.app").toString();
