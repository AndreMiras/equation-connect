import { ZonesOverviewType } from "equation-connect";
import { FC } from "react";

import ZoneOverview from "./ZoneOverview";

interface ZonesOverviewProps {
  installationId: string;
  zones: ZonesOverviewType;
}

const ZonesOverview: FC<ZonesOverviewProps> = ({ installationId, zones }) => (
  <>
    {zones &&
      Object.entries(zones).map(([zoneId, zone]) => (
        <ZoneOverview
          key={zoneId}
          installationId={installationId}
          zoneId={zoneId}
          zone={zone}
        />
      ))}
  </>
);

export default ZonesOverview;
