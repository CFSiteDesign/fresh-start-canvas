import { Segmented } from "@/components/desk/kit";
import { REGIONS, type Region } from "@/lib/region";

/** For the team only: preview the UK or US version of a tab. Ambassadors get their own automatically. */
export function RegionSwitch({
  id,
  region,
  onChange,
}: {
  id: string;
  region: Region;
  onChange: (r: Region) => void;
}) {
  return (
    <Segmented
      id={`${id}-region`}
      value={region}
      onChange={onChange}
      options={REGIONS.map((r) => ({
        value: r,
        label: r === "UK" ? "UK version" : "US version",
        tip: "Team only. Ambassadors see their own country's version.",
      }))}
    />
  );
}
