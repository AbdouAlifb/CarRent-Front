import fs from "fs";
import path from "path";

/**
 * The privacy policy renders with Header2 (the header WITHOUT the search nav),
 * like the terms page it shares a design with. Importing the router here would
 * pull the whole app in, so this asserts against the route tables as source
 * text — enough to catch the real failure mode, which is the page being
 * registered in BOTH tables at once. When that happens the layout silently
 * depends on react-router's tie-breaking between two equally-specific routes,
 * and the search bar reappears.
 */
const read = (relative: string) =>
  fs.readFileSync(path.join(__dirname, "..", "..", "..", relative), "utf8");

describe("privacy policy routing", () => {
  const routerLink = read("router/router.link.tsx");
  const router = read("router/router.tsx");

  it("is registered in the Header2 layout block", () => {
    expect(router).toContain("all_routes.privacyPolicy");
    expect(router).toContain(
      'import PrivacyPolicy from "../pages/privacypolicy/privacypolicy"'
    );

    // …and inside Header2PageLayout, not one of the Header (search) layouts.
    const block = router.slice(
      router.indexOf("<Header2PageLayout />"),
      router.indexOf("</Route>", router.indexOf("<Header2PageLayout />"))
    );
    expect(block).toContain("all_routes.privacyPolicy");
  });

  it("is NOT also registered in pageroutes, which uses the search header", () => {
    const pageroutes = routerLink.slice(
      routerLink.indexOf("export const pageroutes"),
      routerLink.indexOf("export const blogroutes")
    );
    expect(pageroutes).not.toContain("<PrivacyPolicy />");
    expect(pageroutes).not.toContain("routes.privacyPolicy");
  });

  it("keeps Header2 free of a search bar", () => {
    const header2 = read("common/header2.tsx");
    expect(header2.toLowerCase()).not.toContain("search");
  });
});
