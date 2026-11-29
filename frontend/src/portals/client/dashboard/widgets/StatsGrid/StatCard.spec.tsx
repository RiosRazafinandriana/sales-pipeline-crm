import { renderToStaticMarkup } from "react-dom/server";
import { Users } from "lucide-react";
import { describe, expect, it } from "vitest";
import StatCard from "./StatCard";

describe("StatCard", () => {
  it("affiche un texte descriptif sans comparaison ni courbe", () => {
    const html = renderToStaticMarkup(
      <StatCard
        title="Agents commerciaux en place"
        value="1"
        supportingText="Actif sur ce projet"
        icon={Users}
        tone="indigo"
      />,
    );

    expect(html).toContain("Actif sur ce projet");
    expect(html).not.toContain("vs periode precedente");
    expect(html).not.toContain('viewBox="0 0 132 28"');
  });

  it("conserve la comparaison et la courbe des autres indicateurs", () => {
    const html = renderToStaticMarkup(
      <StatCard
        title="Nouveaux leads"
        value="4"
        change="+ 25 %"
        icon={Users}
        tone="blue"
        points={[1, 2, 4]}
      />,
    );

    expect(html).toContain("+ 25 %");
    expect(html).toContain("vs periode precedente");
    expect(html).toContain('viewBox="0 0 132 28"');
  });
});
